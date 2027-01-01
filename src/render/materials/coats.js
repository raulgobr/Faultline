import {PALETTE} from '../../game/livestock-kinds.js'

// The coats of the farm animals and the pets. A part with FUR, WOOL, FEATHER, HORN
// or WET_HIDE and a parameter from 900 on wears a row of this table over its own
// colour: 900 + row, and 50 more where the hair runs along the leg or the tail.
// The model tells where: its two texture numbers are
//   x  above zero lies the second coat: patches, stripes, a star
//   y  to 1 bare skin, to -1 the colour of the legs, the mane or the hackles
// On HORN an x beyond 8 is an eyeball. Then both, less ten, are angles from its gaze.
export const COAT=900,ALONG=50
const NONE='vec3(-1.)'
const rows={
  HOLSTEIN:{second:'vec3(.022,.02,.019)',tips:NONE,bare:'vec3(.62,.36,.3)',horn:'vec3(.1,.085,.065)',iris:'vec3(.03,.017,.01)',slot:'vec2(1.25,.62)'},
  BROWN:{second:NONE,tips:'vec3(.62,.5,.35)',bare:'vec3(.2,.13,.1)',horn:'vec3(.3,.24,.16)',iris:'vec3(.03,.017,.01)',slot:'vec2(1.25,.62)',pale:.55},
  WOOL:{second:NONE,tips:'vec3(.034,.029,.026)',bare:'vec3(.05,.035,.032)',horn:'vec3(.06,.05,.04)',iris:'vec3(.42,.25,.07)',slot:'vec2(1.5,.3)'},
  DARK_WOOL:{second:NONE,tips:'vec3(.02,.017,.015)',bare:'vec3(.03,.02,.02)',horn:'vec3(.05,.04,.03)',iris:'vec3(.42,.25,.07)',slot:'vec2(1.5,.3)'},
  BAY:{second:'vec3(.78,.75,.7)',tips:'vec3(.013,.012,.012)',bare:'vec3(.035,.028,.026)',horn:'vec3(.05,.042,.035)',iris:'vec3(.028,.014,.008)',slot:'vec2(1.2,.6)',pale:.12},
  CHESTNUT:{second:'vec3(.78,.75,.7)',tips:'vec3(.56,.33,.15)',bare:'vec3(.14,.08,.065)',horn:'vec3(.2,.15,.1)',iris:'vec3(.028,.014,.008)',slot:'vec2(1.2,.6)',pale:.15},
  GOAT:{second:'vec3(.8,.77,.7)',tips:'vec3(.05,.034,.024)',bare:'vec3(.34,.2,.16)',horn:'vec3(.16,.125,.085)',iris:'vec3(.5,.31,.08)',slot:'vec2(1.5,.3)',pale:.2},
  HEN:{second:'vec3(.05,.026,.013)',tips:'vec3(.05,.026,.013)',bare:'vec3(.6,.035,.022)',horn:'vec3(.62,.4,.09)',iris:'vec3(.72,.25,.03)',slot:'vec2(.42)'},
  ROOSTER:{second:'vec3(.008,.022,.018)',tips:'vec3(.72,.3,.045)',bare:'vec3(.62,.028,.018)',horn:'vec3(.62,.4,.09)',iris:'vec3(.72,.25,.03)',slot:'vec2(.42)'},
  COLLIE:{second:'vec3(.8,.78,.73)',tips:'vec3(.32,.14,.045)',bare:'vec3(.012)',horn:'vec3(.03,.027,.025)',iris:'vec3(.12,.05,.018)',slot:'vec2(.5)'},
  PLAIN:{second:NONE,tips:NONE,bare:'vec3(.012)',horn:'vec3(.04,.035,.03)',iris:'vec3(.11,.05,.02)',slot:'vec2(.5)',pale:.4},
  TERRIER:{second:'vec3(.24,.11,.045)',tips:'vec3(.02,.017,.015)',bare:'vec3(.012)',horn:'vec3(.05,.042,.035)',iris:'vec3(.07,.03,.012)',slot:'vec2(.5)'},
  TABBY:{second:'vec3(.04,.027,.018)',tips:'vec3(.72,.68,.6)',bare:'vec3(.5,.24,.2)',horn:'vec3(.5,.42,.36)',iris:'vec3(.42,.5,.08)',slot:'vec2(.16,1.05)',pale:.7},
  SOLID:{second:NONE,tips:NONE,bare:'vec3(.3,.16,.14)',horn:'vec3(.4,.34,.3)',iris:'vec3(.62,.42,.05)',slot:'vec2(.16,1.05)',pale:.1}
}
const cases=Object.entries(rows).map(([name,r])=>`    case ${PALETTE[name]}:second=${r.second};tips=${r.tips};bare=${r.bare};horn=${r.horn};iris=${r.iris};slot=${r.slot};pale=${(r.pale??0).toFixed(2)};break;`).join('\n')
export const coatsGLSL=`
bool dressed(){return id==0.&&seed>=${COAT}.&&seed<${COAT+2*ALONG}.;}
// Changes the colour that a part of an animal wears here. True when nothing is left to do.
bool dress(inout Surface s,inout vec3 own,bool horned,bool wet,vec3 q,float px){
  vec3 second=${NONE},tips=${NONE},bare=vec3(.3),horn=vec3(.1),iris=vec3(.03);
  vec2 slot=vec2(.5);
  float pale=0.;
  switch(int(mod(seed-${COAT}.,${ALONG}.)+.5)){
${cases}
  }
  if(horned&&uv.x>8.){
    // The ball of an eye: dark rim, iris with fine rays, pupil, a wet shine over it.
    vec2 a=uv-10.;
    float r=length(a),w=fwidth(r)+.02,turn=atan(a.y,a.x),ray=(grain3(vec3(cos(turn)*9.,sin(turn)*9.,r*4.)).x-.5)*.8;
    float pupil=length(a/max(slot*.62,.04));
    vec3 ring=iris*(1.+ray)*mix(1.25,.4,smoothstep(.6,1.12,r));
    s.albedo=mix(vec3(.2,.15,.12),ring,1.-smoothstep(1.16-w,1.16+w,r));
    s.albedo=mix(s.albedo,vec3(.004),1.-smoothstep(1.-w*2.5,1.+w*2.5,pupil));
    s.albedo*=1.-.75*smoothstep(1.25,1.6,r);
    s.rough=.045;
    s.ao=1.;
    return true;
  }
  if(horned){own=horn;return false;}
  if(wet){own=bare;return false;}
  // No line in a coat is sharp: single hairs of both sides reach over it.
  float hair=(grain3(vec3(q.xy*160.,q.z*26.)).x-.5)*resolved(.012,px),wave=(speck(local*23.).x-.5)*.5;
  float who=fract(dot(tint.rgb,vec3(37.1,61.7,83.3)))-.5;
  if(second.r>=0.)own=mix(own,second,smoothstep(-.09,.09,uv.x+(hair*1.1+wave)*.32+who*.16));
  if(tips.r>=0.)own=mix(own,tips,smoothstep(.2,.8,-uv.y+(hair+wave)*.35));
  own*=1.+pale*smoothstep(.15,-.85,face.y);
  float skin=smoothstep(.3,.7,uv.y+(hair+wave)*.3);
  if(skin>0.){
    own=mix(own,bare*(.85+.3*wave),skin);
    if(skin>.95){
      vec4 fold=speck(local*140.);
      s.albedo=own*(.9+.2*fold.x);
      s.rough=.55;
      relief(s,fold.yzw*.12*resolved(.008,px));
      return true;
    }
  }
  return false;
}
// Short hair that lies close: it shines along the body and shows its strokes only
// from a step away. The long hair of a shepherd dog lies in locks.
void sleek(inout Surface s,vec3 own,vec3 q,vec3 aside,float cloud,float facing,float px){
  bool shaggy=mod(seed-${COAT}.,${ALONG}.)>${PALETTE.COLLIE}.-.5&&mod(seed-${COAT}.,${ALONG}.)<${PALETTE.COLLIE}.+.5;
  float hair=(grain3(vec3(q.xy*640.,q.z*46.)).x-.5)*resolved(.0034,px),lock_=(grain3(vec3(q.xy*(shaggy?62.:120.),q.z*(shaggy?11.:19.))).x-.5)*resolved(shaggy?.03:.016,px);
  float deep=shaggy?1.:.34;
  s.albedo=own*(.9+.2*cloud)*(1.+hair*.6+lock_*.8*deep)*(1.+.22*max(-face.y,0.));
  relief(s,aside*(hair*.3+lock_*.34*deep));
  s.ao*=1.-.6*max(-lock_,0.)*deep;
  s.rough=shaggy?.8:.62;
  s.albedo+=own*.3*pow(1.-facing,3.);
}
// Feathers of a tame bird, laid like tiles from the head to the tail. The vanes are
// soft and none lies quite like its neighbour.
void plumed(inout Surface s,vec3 own,vec3 q,vec3 way,vec3 aside,float cloud,float px){
  vec4 stir=speck(local*31.);
  vec2 cell=vec2(atan(q.x,q.y+.001)*3.2,q.z/.023)+stir.yz*.42;
  cell.x+=.5*mod(floor(cell.y),2.);
  vec2 c=fract(cell)-.5;
  float seen=resolved(.014,px),h=hash12(floor(cell)+7.),rim=smoothstep(.28,.52,length(vec2(c.x*.85,max(c.y+.1,0.))));
  float barb=(grain3(vec3(q.xy*700.,q.z*240.)).x-.5)*resolved(.003,px);
  // Each long feather of the tail is one vane with a sheen, not a row of tiles.
  if(uv.x>1.5){
    s.albedo=own*(.85+.3*cloud)*(1.+barb*.8);
    s.rough=.4;
    return;
  }
  s.albedo=own*(.86+.28*cloud)*(1.+barb*.6)*(1.+.3*(h-.5)*seen)*(1.-.3*rim*seen);
  s.albedo*=1.+.16*lineAA(abs(c.x),.04,px/.02)*seen;
  relief(s,(way*c.y*.16+aside*c.x*.12)*seen+stir.yzw*.05);
  s.rough-=.1*(1.-rim)*seen;
}
`
