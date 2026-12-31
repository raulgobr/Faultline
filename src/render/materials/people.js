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
  relief(s,grain3(local*900.).yzw*.04*resolved(.0015,px)+grain3(local*60.).yzw*.007);
}
void hairSurface(inout Surface s,float px){
  // Locks fall along the head, every one a little lighter or darker.
  float a=atan(local.x,local.z);
  vec4 lock=grain3(vec3(a*13.,local.y*9.,2.)),strand=grain3(vec3(a*74.,local.y*13.,5.));
  float fine=resolved(.004,px),tip=clamp(.5-local.y/max(size.y,.01),0.,1.);
  s.albedo=max(base,vec3(.009))*(.72+.24*lock.x+(strand.x-.5)*.26*fine)*mix(.6,1.15,tip);
  vec3 across=vec3(cos(a),0.,-sin(a));
  relief(s,across*(lock.y*.18+strand.y*.13*fine));
  s.rough=.64+.1*(strand.x-.5)*fine;
  s.f0=.036;
  s.ao*=.6+.4*lock.x;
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
    relief(s,crease.yzw*vec3(.1,.28,.1)*joint+slack.yzw*vec3(.13,.04,.13));
    s.ao*=1.-.3*joint*smoothstep(.55,.2,crease.x);
  }else{
    // The mesh has the large folds. Here come the small ones, pulled down
    // from the shoulders and across the waist.
    vec4 drape=grain3(vec3(local.x*19.+local.y*5.,local.y*5.,local.z*19.)+who);
    vec4 pull=grain3(vec3(local.x*8.,local.y*24.+local.x*9.,local.z*8.)-who);
    float waist=smoothstep(.5,.2,along);
    relief(s,drape.yzw*vec3(.11,.03,.11)+pull.yzw*vec3(.05,.13,.05)*(.3+waist));
    s.ao*=1.-.16*smoothstep(.45,.15,drape.x);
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
  // A row of stitches along the hem. Jackets and hoodies have their texture
  // seam in front, and that is where they close.
  float hem=lineAA(abs(uv.y-.045)*size.y,.0013,px);
  if(seed==3.&&!vivid&&local.z>0.&&abs(fract(uv.x+.5)-.5)<.06){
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
  // ground.js skips people, because their normals bend too much for its coat.
  float powder=powderOn(s.normal);
  coat(s,vec3(.44,.4,.345),.95,clamp(powder*1.2,0.,.9));
}
`

// The smooth bodies of people-shaders.js. `local` is the place on the body in
// its rest pose, in metres. Their pictures carry the drawing around a middle
// grey, the wardrobe gives the colour. Skin, hair and cloth have modules of
// their own beside this one.
export const dyeGLSL=`
vec3 dyed(vec3 paint){return toLinear(min(tint*paint*2.,1.));}
`
export const bodyGLSL=`
// Rain darkens what soaks it up and makes it shine, on the rest it stands in beads.
void soak(inout Surface s,float much,float px){
  float wet=climate.z;
  if(wet<=0.)return;
  float open_=clamp(.35+.75*s.normal.y,0.,1.),in_=wet*mix(.55,1.,open_);
  s.albedo*=1.-.46*in_*much;
  s.rough*=1.-.34*in_*much;
  if(much>.5)return;
  vec4 bead=grain3(local*vec3(260.,210.,260.)+seed);
  float drop=smoothstep(.64,.8,bead.x)*in_*resolved(.005,px);
  relief(s,bead.yzw*.2*drop);
  s.rough=mix(s.rough,.12,drop);
}
void clothSurface(inout Surface s,vec3 paint,vec3 bump,float px,bool legs){
  vec3 who=vec3(seed*7.,seed*3.,seed*11.),c=max(dyed(paint),vec3(.01)),dye=toLinear(tint);
  // The picture of a model has its seams and large folds. These are the small
  // ones: they pull across a bent elbow or knee, and hang down elsewhere.
  float bent=smoothstep(.05,.5,bending);
  if((kit&CAMO)!=0)c=camouflage(c,who,px);
  vec4 crease=grain3(vec3(local.x*11.,local.y*31.+local.x*13.,local.z*11.)+who);
  vec4 drape=grain3(vec3(local.x*21.+local.y*4.,local.y*5.5,local.z*21.)-who);
  relief(s,crease.yzw*vec3(.08,.24,.08)*(.18+bent)+drape.yzw*vec3(.09,.03,.09));
  s.ao*=1.-.26*(.18+bent)*smoothstep(.5,.2,crease.x)-.1*smoothstep(.45,.15,drape.x);
  s.f0=.035;
  Stuff of=weave(s,c,who,legs&&dye.b>dye.r*1.75&&dye.b<.3&&dye.b>.03,px);
  // Loose fibres catch light along the outline.
  float nv=clamp(dot(s.normal,V),0.,1.);
  s.albedo=min(c*(1.-.07*of.fuzz+of.fuzz*pow(1.-nv,3.)),vec3(.88));
  s.rough=clamp(of.rough+(bump.b-.502)*.9,.2,1.);
  soak(s,of.wet,px);
}
// Shoes, and whatever has their colour further up: straps, vests and helmets
// of nylon and hard plastic.
void leatherSurface(inout Surface s,vec3 paint,vec3 bump,float px){
  bool sport=toLinear(tint).g>.25;
  float sole=stuff==0?1.-smoothstep(.018,.026,local.y):0.,gear=smoothstep(.36,.5,local.y);
  s.albedo=mix(max(dyed(paint),vec3(.013)),sport?vec3(.6):vec3(.02),sole);
  s.f0=.04;
  if(stuff==OF_POLISHED){
    // Dress shoes: leather under a thin layer of wax, not metal like a buckle.
    relief(s,hide(local*vec3(480.,420.,480.)).yzw*.025*resolved(.005,px)+grain3(local*vec3(60.,40.,60.)).yzw*.05);
    s.rough=clamp(.3+(bump.b-.502)*.9,.2,1.);
    soak(s,.1,px);
    return;
  }
  if(stuff!=0){
    vec3 c=s.albedo;
    if(stuff==OF_LEATHER||stuff==OF_SUEDE||stuff==OF_CANVAS||stuff==OF_KNIT||stuff==OF_COTTON||stuff==OF_NYLON){
      s.rough=weave(s,c,vec3(seed),false,px).rough+(bump.b-.502)*.9;
      s.albedo=c;
    }else hardSurface(s,bump,px);
    soak(s,.2,px);
    return;
  }
  vec4 grain=hide(local*vec3(480.,420.,480.));
  relief(s,grain.yzw*.05*resolved(.004,px)*(1.-gear)+grain3(local*vec3(90.,60.,90.)).yzw*.05*resolved(.011,px));
  s.rough=clamp(mix(mix(sport?.7:.42,.85,sole),.8,gear)+(bump.b-.502)*.9,.12,1.);
  soak(s,.2,px);
}
// Up to three wounds. A stain soaks through the cloth from the middle, runs
// down a little, shines while it is wet and turns brown in a minute or two.
void bleed(inout Surface s){
  if(hurt<=0.)return;
  vec4 age=texelFetch(bonesNow,ivec2(37,row),0),fray=grain3(local*vec3(52.,34.,52.)+seed);
  float fine=grain3(local*210.).x;
  for(int i=0;i<3;i++){
    vec4 spot=texelFetch(bonesNow,ivec2(34+i,row),0);
    if(spot.w<=0.||share[i]<.02)continue;
    vec3 d=local-spot.xyz;
    // Some threads let it run down further than others.
    float grown_=1.-.68*exp(-age[i]*.16),thread=smoothstep(.42,.8,grain3(vec3(local.x*88.,local.y*5.,local.z*88.)+seed).x);
    float run=d.y<0.?1./(1.+grown_*(.5+2.2*thread)):1.;
    float far=length(d*vec3(1.,run,1.))/(spot.w*grown_*(.72+.42*fray.x+.16*fine));
    float soaked=(1.-smoothstep(.74,1.,far))*smoothstep(.02,.3,share[i]),deep=1.-smoothstep(.1,.42,far);
    float dry=smoothstep(12.,95.,age[i]);
    vec3 blood=mix(vec3(.072,.0022,.002),vec3(.022,.0062,.0045),dry)*(1.-.6*deep);
    s.albedo=mix(s.albedo,s.albedo*vec3(.16,.012,.012)+blood,soaked*(.86+.13*deep));
    s.rough=mix(s.rough,mix(.2+.16*fine,.72,dry),soaked*(.55+.45*deep));
    s.f0=mix(s.f0,.045,soaked);
  }
}
void bodySurface(inout Surface s,vec3 bump){
  float px=pixelSize();
  vec3 paint=texture(wear,uv).rgb;
  // Cards of hair keep the blue of the relief for their holes.
  if(stuff!=OF_CARDS&&finish!=6.)s.normal=raised(s.normal,slopeOf(bump));
  if(finish==1.)fleshSurface(s,paint,bump,px);
  else if(finish==2.)locksSurface(s,paint,bump,px);
  else if(finish==3.||finish==4.)clothSurface(s,paint,bump,px,finish==4.);
  else if(finish==5.)leatherSurface(s,paint,bump,px);
  else if(finish==6.)eyeSurface(s,paint,bump);
  else{
    s.albedo=clamp(toLinear(paint),vec3(.012),vec3(.85));
    s.f0=.04;
    s.rough=clamp((finish==7.?.62:.75)+(bump.b-.502)*.9,.1,1.);
    if(stuff==0)relief(s,grain3(local*vec3(150.,130.,150.)).yzw*.04*resolved(.007,px));
    else if(stuff==OF_COTTON||stuff==OF_KNIT||stuff==OF_WOOL||stuff==OF_DENIM||stuff==OF_SATIN||stuff==OF_FLEECE||stuff==OF_SUEDE||stuff==OF_FUR){
      vec3 c=s.albedo;
      s.rough=weave(s,c,vec3(seed),false,px).rough;
      s.albedo=c;
    }else hardSurface(s,bump,px);
    soak(s,finish==7.?.2:.8,px);
  }
  gearSurface(s,px);
  bleed(s);
  if(finish==6.)return;
  // Powder settles on shoulders and in folds, and what a cloud has left on
  // somebody stays there.
  vec4 patch_=grain3(local*vec3(9.,7.,9.)+seed*5.);
  float laid=dust*(.42+.34*s.normal.y+.5*(patch_.x-.35))*(finish==1.?.72:1.);
  coat(s,vec3(.44,.4,.345),.95,clamp(max(powderOn(s.normal)*1.2,laid),0.,.9));
}
`
