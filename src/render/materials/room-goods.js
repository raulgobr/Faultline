import {GOODS} from '../../game/room-kinds.js'

// What stands on shelves, the fronts of cupboards and the leaves of plants when
// they are seen from close by. The corners of such a close-up have 64 and a
// code of GOODS in u. In v the whole part is the number of the thing, which
// picks its colours, and the rest says how far up on the thing the corner is.
const names=Object.entries(GOODS).map(([name,n])=>`const float G_${name}=${n}.;`).join('\n')
export const roomGoodsGLSL=`
${names}
// Print from a distance: words of uneven length in rows. Cells in metres.
float print_(vec2 m,vec2 cell,float key,float px){
  vec2 i=floor(m/cell);
  return step(.36,hash12(i+key))*step(.42,fract(m.y/cell.y))*resolved(cell.y,px);
}
void goodsSurface(inout Surface s,RoomFace f,float kind,float variant){
  float code=floor(uv.x-63.9),n=floor(uv.y),up=uv.y-n,key=kind==R_SHELF?floor(variant/16.):mod(variant,16.);
  vec3 a=abs(face);
  f.m=a.y>max(a.x,a.z)?local.xz:a.x>a.z?local.zy:local.xy;
  float h=hash12(vec2(n,key+3.)),g=hash12(vec2(n+7.,key+1.)),q=hash12(vec2(n+19.,key+5.));
  vec3 tone=stockHue(h*1.7+.05),other=stockHue(g*2.3+.4);
  bool front=face.z>.5;
  s.rough=.5;
  if(code==G_PAINT||code==G_UPRIGHT){
    // The baked shading of a sunken panel was measured at its corners, deep
    // under the frame, and would make all of it black. main() multiplies by it.
    s.ao=max(cavity,.74)/max(cavity,.02);
    if(base.r>base.b*1.5)s.albedo=timber(s,f,base,code==G_PAINT?f.m:f.m.yx,f.key+n*.17);
    else rolled(s,f,base,.42);
  }else if(code==G_BOOK){
    vec3 c=mix(tone*.34+.03,vec3(.055,.05,.045),step(.74,g));
    c=mix(c,vec3(.62,.57,.46),step(.87,q));
    float cloth=1.+.25*speck(f.m,.0016,f.px);
    if(front){
      vec3 ink=q>.87?vec3(.12,.05,.04):g>.5?vec3(.62,.45,.17):vec3(.7,.67,.6);
      float bands=step(abs(up-.88),.008)+step(abs(up-.845),.004)+step(abs(up-.115),.008);
      float label=step(abs(up-.66),.085)*step(h,.36);
      c=mix(c,q>.5?vec3(.05,.045,.04):vec3(.6,.55,.42),label);
      float words=print_(local.yx,vec2(.0052,.0085),n,f.px)*step(abs(up-.5),h<.36?0.:.2+.1*g)+print_(local.xy,vec2(.005,.0075),n,f.px)*label;
      c=mix(c,label>.5?vec3(.55,.42,.18):ink,min(1.,bands*step(.3,g)+words*.8));
    }
    s.albedo=c*cloth;
    s.rough=mix(.62,.3,step(.6,q));
  }else if(code==G_PAGES)s.albedo=vec3(.68,.62,.49)*(1.+.35*speck(vec2(local.x,local.z*.04),.0013,f.px)),s.rough=.9;
  else if(code==G_FILE){
    s.albedo=h<.42?vec3(.022,.024,.027):h<.64?vec3(.03,.08,.17):h<.82?vec3(.36,.35,.32):vec3(.26,.035,.03);
    s.albedo*=1.+.4*speck(f.m,.0019,f.px);
    s.rough=.42;
  }else if(code==G_LABEL){
    float words=print_(local.xy+g,vec2(.006,.0105),n,f.px)*step(abs(up-.55),.36);
    s.albedo=mix(vec3(.78,.76,.7),q<.3?tone*.5:vec3(.06),words*.85);
    s.albedo=mix(s.albedo,tone*.7,step(.88,up)*step(.4,g));
    s.rough=.75;
  }else if(code==G_PACKET||code==G_CAN){
    vec3 c=tone*.8+.04,paper=mix(vec3(.74,.71,.63),other*.7+.05,step(.6,q));
    if(q<.25)c=vec3(.7,.67,.58);
    float wave=.03*sin(f.m.x*60.+n);
    c=mix(c,paper,step(abs(up-.62+wave),.17));
    c=mix(c,other*.45,step(abs(up-.33),.014)+step(.93,up)*step(.5,g));
    c=mix(c,q<.6?vec3(.05,.045,.05):other*.4,print_(f.m,vec2(.013,.024),n,f.px)*step(abs(up-.62),.1)*step(.3,a.z));
    c=mix(c,vec3(.12),print_(f.m,vec2(.0045,.0068),n+3.,f.px)*step(abs(up-.2),.1)*.7);
    s.albedo=c;
    s.rough=.32+.25*g;
    if(code==G_CAN&&abs(up-.5)>.45){s.albedo=vec3(.5,.5,.49);s.metal=1.;s.rough=.3;}
  }else if(code==G_BOTTLE){
    vec3 c=h<.36?vec3(.012,.045,.016):h<.7?vec3(.15,.05,.008):vec3(.20,.21,.18);
    s.rough=.08;
    s.f0=.05;
    s.albedo=c*(.6+.8*up);
    float label=step(abs(up-.31),.13);
    vec3 paper=mix(vec3(.72,.66,.52),tone*.5,step(.68,q));
    paper=mix(paper,vec3(.1,.07,.05),print_(vec2(f.m.x+f.m.y*.02,f.m.y),vec2(.006,.011),n,f.px)*.8);
    s.albedo=mix(s.albedo,paper,label);
    s.rough=mix(s.rough,.6,label);
    if(up>.86){s.albedo=mix(tone*.4,vec3(.42,.3,.09),step(.5,g));s.rough=.35;}
    if(kind==R_SHELF)s.emit=c*.35*(1.-label)*step(up,.86);
  }else if(code==G_CLOTH){
    vec3 c=mix(tone*.4+.03,vec3(.52,.48,.41),step(.55,g));
    weave(s,f,c,n);
    s.albedo=mix(s.albedo,s.albedo*.55,step(.74,q)*step(.5,fract(f.m.y/.011+f.m.x*0.)));
  }else if(code==G_SLEEVE){
    // A cover: a ground, one large figure and a line of type.
    vec2 m=vec2(fract((local.x+size.x*.5)/.32)-.5,up-.5);
    float disc=smoothstep(.002+f.px*3.,0.,length(m-(vec2(h,g)-.5)*.4)-.16-.2*q),bar=step(abs(m.x+m.y*(g*2.-1.)-.1),.05+.1*h);
    vec3 c=mix(tone*.7+.03,other*.8+.05,g<.6?disc:bar);
    c=mix(c,vec3(.72,.69,.6),print_(local.xy,vec2(.014,.027),n,f.px)*step(abs(up-.88),.05));
    s.albedo=front?c:tone*.4;
    s.rough=.35;
  }else if(code==G_BREAD){
    float crust=noise2(f.m*38.+n)*.6+noise2(f.m*110.+n)*.4;
    s.albedo=mix(vec3(.60,.36,.13),vec3(.30,.115,.03),clamp(up*1.15-.25+.5*(crust-.5),0.,1.));
    s.albedo=mix(s.albedo,vec3(.78,.70,.55),.55*smoothstep(.62,.8,noise2(f.m*vec2(26.,60.)+n))*step(.35,h));
    s.rough=.62;
    dent(s,f,vec2(speck(f.m,.009,f.px),speck(f.m+3.,.009,f.px))*.5);
  }else if(code==G_CARTON){
    s.albedo=vec3(.40,.26,.135)*(.82+.36*h)*(.93+.1*noise2(f.m*vec2(5.,120.)));
    if(front)s.albedo=mix(s.albedo,vec3(.09,.07,.05),print_(local.xy,vec2(.021,.036),n,f.px)*step(abs(up-.3),.1)*step(.35,g)*.8);
    s.rough=.88;
  }else if(code==G_LINING)s.albedo=(base.r>base.b*1.5?timber(s,f,base,f.m.yx,f.key):base)*.62,s.rough=.7;
  else if(code==G_GLASS){
    if(ign(gl_FragCoord.xy,quality>.5?frameIndex:0.)>.16)discard;
    s.albedo=vec3(.02,.025,.026);
    s.rough=.04;
  }else if(code==G_LIGHT){s.albedo=vec3(.7);s.emit=vec3(.86,.95,1.)*2.6;}
  else if(code==G_LEAF){
    // Glossy above, dull below, paler along the middle rib.
    vec3 c=mix(vec3(.035,.105,.028),vec3(.10,.19,.045),h)*(.75+.5*noise2(f.m*21.+n));
    c=mix(c,vec3(.24,.32,.12),smoothstep(.055,.0,abs(up-.5))*.6);
    s.albedo=gl_FrontFacing?c:c*1.25+.015;
    s.rough=gl_FrontFacing?.34:.7;
  }else if(code==G_FRUIT){
    s.albedo=mix(base,base*vec3(.62,.8,.55),smoothstep(.35,.8,noise2(f.m*30.+n)))*(.8+.35*h);
    s.rough=.3;
  }else{s.albedo=mix(vec3(.62,.6,.55),tone*.55+.04,step(.35,g));s.rough=.22;}
}
`
