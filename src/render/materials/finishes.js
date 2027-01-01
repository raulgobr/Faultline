import {FINISH as F} from '../../game/finishes.js'
import {PBR_LAYERS} from './common.js'
import {natureGLSL,natureLooks} from './finishes-nature.js'

// What a baked model is made of, corner by corner: see src/game/finishes.js.
// Colours are linear. `mirror` is the reflectance at a straight look, 1 for
// bare metal. `grain` counts bumps per metre and `deep` is their slope. `soil`
// says how readily dust and grease stay. A photo layer needs its tile in metres.
const layer=(...names)=>names.map(n=>PBR_LAYERS.indexOf(n)).find(i=>i>=0)??-1
const looks={
  [F.OWN]:      {colour:[.3,.3,.3],rough:.6},
  [F.RUBBER]:   {colour:[.017,.0165,.016],rough:.57,grain:380,deep:.05,soil:1.1},
  [F.PLASTIC]:  {colour:[.0125,.0125,.013],rough:.52,grain:640,deep:.16,soil:.9},
  [F.GLOSS_BLACK]:{colour:[.006,.006,.0065],rough:.05,mirror:.052,grain:170,deep:.0025,soil:.35},
  [F.GAP]:      {colour:[.004,.004,.004],rough:.9,mirror:.02,grain:90,soil:.2},
  [F.TYRE]:     {colour:[.019,.0185,.018],rough:.74,grain:460,deep:.05,soil:1},
  [F.CHROME]:   {colour:[.68,.69,.7],rough:.045,mirror:1,grain:12,deep:.004,soil:.3},
  [F.ALUMINIUM]:{colour:[.64,.65,.66],rough:.27,mirror:1,grain:60,deep:.004,soil:.5},
  [F.STEEL]:    {colour:[.45,.44,.425],rough:.4,mirror:1,grain:130,deep:.035,soil:.8},
  [F.DARK_STEEL]:{colour:[.105,.1,.096],rough:.47,mirror:1,grain:230,deep:.13,soil:.9},
  [F.GALVANISED]:{colour:[.5,.515,.525],rough:.42,mirror:1,grain:210,deep:.012,soil:.8},
  [F.BRASS]:    {colour:[.72,.49,.2],rough:.22,mirror:1,grain:90,deep:.012,soil:.4},
  [F.COPPER]:   {colour:[.72,.36,.235],rough:.27,mirror:1,grain:90,deep:.015,soil:.4},
  [F.PATINA]:   {colour:[.2,.39,.32],rough:.8,grain:170,deep:.08,soil:.4},
  [F.RUSTY]:    {colour:[.17,.068,.031],rough:.86,grain:120,deep:.2,soil:.3,photo:layer('rust'),tile:2.2},
  [F.DISC]:     {colour:[.42,.41,.4],rough:.25,mirror:1,grain:300,deep:.012,soil:.5},
  [F.REFLECTOR]:{colour:[.86,.87,.88],rough:.05,mirror:1,grain:60,soil:0},
  [F.CLEAR]:    {colour:[.8,.85,.88],rough:.03,mirror:1,grain:8,soil:0},
  [F.RED_LENS]: {colour:[.33,.0055,.0065],rough:.05,mirror:.055,grain:140,soil:.3},
  [F.AMBER_LENS]:{colour:[.62,.165,.009],rough:.05,mirror:.055,grain:140,soil:.3},
  [F.SCREEN]:   {colour:[.008,.01,.012],rough:.12,mirror:.05,grain:60,soil:.1},
  [F.WINDOW]:   {colour:[.008,.0105,.0115],rough:.03,mirror:.075,grain:3,deep:.005,soil:.45},
  [F.LEATHER]:  {colour:[.024,.0225,.022],rough:.46,mirror:.045,grain:430,deep:.17,soil:.3,photo:layer('leather'),tile:.5},
  [F.CLOTH]:    {colour:[.045,.047,.052],rough:.93,mirror:.03,grain:380,deep:.2,soil:.3,photo:layer('fabric'),tile:.4},
  [F.CARPET]:   {colour:[.026,.026,.028],rough:.97,mirror:.025,grain:260,deep:.62,soil:.6},
  [F.CANVAS]:   {colour:[.23,.205,.145],rough:.92,mirror:.03,grain:190,deep:.07,soil:1.1},
  [F.ROPE]:     {colour:[.4,.315,.2],rough:.9,mirror:.03,grain:420,deep:.22,soil:.7},
  [F.TINT]:     {colour:[.5,.5,.5],rough:.36,soil:1},
  [F.WHITE]:    {colour:[.66,.665,.655],rough:.33,soil:1},
  [F.BLACK]:    {colour:[.014,.014,.0145],rough:.38,soil:.9},
  [F.RED]:      {colour:[.42,.022,.014],rough:.33,soil:.9},
  [F.YELLOW]:   {colour:[.72,.42,.022],rough:.35,soil:1},
  [F.ORANGE]:   {colour:[.72,.17,.012],rough:.35,soil:1},
  [F.BLUE]:     {colour:[.024,.085,.28],rough:.34,soil:.9},
  [F.GREEN]:    {colour:[.03,.145,.06],rough:.36,soil:.9},
  [F.GREY]:     {colour:[.17,.175,.18],rough:.4,soil:1},
  [F.CREAM]:    {colour:[.62,.53,.37],rough:.38,soil:1},
  [F.OLIVE]:    {colour:[.078,.083,.041],rough:.66,soil:1.3},
  [F.SAND]:     {colour:[.4,.3,.17],rough:.68,soil:1.2},
  [F.WOOD]:     {colour:[.25,.135,.062],rough:.6,grain:90,deep:.03,soil:.6},
  [F.WOOD_TINT]:{colour:[.4,.4,.4],rough:.48,grain:90,deep:.03,soil:.8},
  [F.CONCRETE]: {colour:[.3,.295,.275],rough:.85,grain:90,deep:.03,soil:.8,photo:layer('concrete'),tile:3},
  [F.BRICK]:    {colour:[.25,.098,.06],rough:.88,grain:90,deep:.03,soil:.8,photo:layer('brick'),tile:2},
  [F.STONE]:    {colour:[.44,.405,.335],rough:.84,grain:90,deep:.03,soil:.8,photo:layer('limestone'),tile:2},
  [F.PLASTER]:  {colour:[.56,.53,.465],rough:.88,grain:90,deep:.03,soil:.8,photo:layer('stucco','plasterInterior'),tile:2},
  [F.TERRACOTTA]:{colour:[.36,.135,.066],rough:.82,grain:140,deep:.04,soil:.7,photo:layer('concreteRough'),tile:1.1,strong:.35},
  [F.ROOFING]:  {colour:[.1,.1,.097],rough:.92,grain:90,deep:.04,soil:.8,photo:layer('roofing'),tile:1.9},
  [F.SLATE]:    {colour:[.075,.083,.095],rough:.62,grain:60,deep:.06,soil:.6,photo:layer('concreteRough'),tile:1.4,strong:.45},
  [F.GRAVEL]:   {colour:[.27,.255,.225],rough:.93,grain:120,deep:.2,soil:.4,photo:layer('gravel','rubble'),tile:1.2},
  [F.SOIL]:     {colour:[.085,.055,.032],rough:.96,grain:90,deep:.25,soil:0,photo:layer('soil'),tile:1.3},
  [F.CERAMIC]:  {colour:[.72,.72,.69],rough:.08,mirror:.05,grain:30,deep:.003,soil:.4},
  [F.TILE]:     {colour:[.62,.63,.6],rough:.12,mirror:.05,grain:30,deep:.004,soil:.7},
  [F.SKIN]:     {colour:[.5,.32,.23],rough:.48,mirror:.03,grain:900,deep:.03,soil:0},
  [F.LEAF]:     {colour:[.062,.13,.024],rough:.55,grain:110,deep:.12,soil:.2},
  [F.LAMP]:     {colour:[.8,.78,.72],rough:.3,soil:.2},
  ...natureLooks
}
export const FINISHES=Math.max(...Object.values(F))+1
const num=x=>Number.isInteger(x)?x+'.':String(x)
const table=(type,name,row)=>`const ${type} ${name}[${FINISHES}]=${type}[${FINISHES}](${Array.from({length:FINISHES},(_,f)=>row(looks[f]??looks[F.OWN])).join(',')});`
const tables=[
  table('vec4','finishLook',({colour,rough})=>`vec4(${[...colour,rough].map(num)})`),
  table('vec4','finishFeel',({mirror=.04,grain=90,deep=0,soil=1})=>`vec4(${[mirror,grain,deep,soil].map(num)})`),
  table('vec3','finishPhoto',({photo=-1,tile=1,strong=1})=>`vec3(${[photo,1/tile,strong].map(num)})`)
].join('\n')

export const finishesGLSL=`
${tables}
// The way a bar was drawn, a disc was turned and a plank has grown: the longer
// one of the two texture axes, in the space of the part.
vec3 grainWay(){
  vec3 a=dFdx(local),b=dFdy(local);
  vec2 p=dFdx(uv),q=dFdy(uv);
  vec3 u=a*q.y-b*p.y,v=b*p.x-a*q.x,t=dot(u,u)>dot(v,v)?u:v;
  return dot(t,t)>1e-22?normalize(t):vec3(0.,1.,0.);
}
// Grease gathers in corners, dust lies on whatever faces up, spray from the road
// reaches the knees of everything that drives.
void soiled(inout Surface s,float open,float much,float cloud,float blot){
  float dry=1.-.7*climate.z,up=max(N.y,0.);
  float corner=smoothstep(.7,.25,open+(blot-.5)*.22)*much;
  float film=(smoothstep(.45,.95,up)*(.1+.3*smoothstep(.35,.7,cloud))+mover*smoothstep(.75,.15,w.y+(blot-.5)*.3)*.4)*much*dry;
  coat(s,vec3(.032,.027,.022),.8,clamp(corner*.75,0.,.85));
  coat(s,vec3(.2,.172,.138),.85,clamp(film*(.5+.8*blot)+corner*.12*dry,0.,.7));
  if(film+corner>.62)s.metal=0.;
}
// Lines left by a brush or a lathe. Each tilts the normal a little to its side,
// so a light becomes a long streak across them.
void brushed(inout Surface s,vec3 way,float often,float tilt,float px){
  vec3 aside=normalize(cross(face,way)+1e-5);
  float across=dot(local,aside),along=dot(local,way);
  float close=resolved(1.6/often,px),far=resolved(9./often,px);
  if(far<=0.)return;
  float line=close>0.?grain3(vec3(across*often,along*3.,1.)).x-.5:0.,band=grain3(vec3(across*often*.17,along*.7,7.)).x-.5;
  relief(s,aside*(line*close+band*far*.8)*tilt);
  s.rough+=(line*close*.5+band*far)*.18;
  s.albedo*=1.+(line*close+band*far)*.12;
}
// A thread runs over one neighbour and under the next.
void woven(inout Surface s,vec2 st,vec3 t,vec3 b,float thread,float deep,float px){
  float near=resolved(thread*2.,px);
  if(near<=0.)return;
  vec2 q=st/thread,c=fract(q)-.5;
  float over=mod(floor(q.x)+floor(q.y),2.);
  float arch=1.-sq(2.*(over>.5?c.x:c.y)),dive=1.-.6*sq(2.*(over>.5?c.y:c.x));
  float h=arch*dive;
  s.albedo*=mix(1.,.45+.8*h,near);
  s.ao*=mix(1.,.6+.4*h,near);
  relief(s,(over>.5?t*c.x:b*c.y)*-deep*near);
}
// The plane of the part that a pattern lies in, and its axes in part space.
void ownPlane(vec3 at,vec3 m,out vec2 st,out vec3 t,out vec3 b){
  bool level=m.y>max(m.x,m.z),front=m.z>m.x;
  st=level?at.xz:front?at.xy:at.zy;
  t=level||front?vec3(1.,0.,0.):vec3(0.,0.,1.);
  b=level?vec3(0.,0.,1.):vec3(0.,1.,0.);
}
// Moulded prisms under a smooth skin. The look goes a centimetre into the red or
// amber plastic, so they shift against the outside as one walks past.
void lensPrisms(inout Surface s,vec2 st,vec3 t,vec3 b,float px){
  vec3 into=inPart(-V);
  vec2 slide=vec2(dot(into,t),dot(into,b))*.011/max(abs(dot(into,face)),.35);
  vec2 q=(st+slide)/.0078,c=fract(q)-.5;
  float near=resolved(.0078,px),wide=resolved(.031,px);
  vec2 a=abs(c);
  float side=a.x>a.y?sign(c.x):sign(c.y)*.5,ridge=1.-smoothstep(.0,.1,abs(a.x-a.y));
  float bar=abs(fract(q.y*.25)-.5);
  float shine=.62+.5*side+.55*ridge+1.3*exp(-dot(c,c)*26.);
  s.albedo*=mix(1.,clamp(shine,.12,2.2),near)*mix(1.,.45+.55*smoothstep(.02,.07,bar),wide);
  s.albedo*=.75+.5*pow(clamp(dot(V,N),0.,1.),2.);
  s.albedo=min(s.albedo,vec3(.9));
}
void paintedScreen(inout Surface s,vec2 st,float px){
  // Rows of figures and a dial, too small to be read.
  vec2 cell=floor(st/vec2(.021,.0068)),q=fract(st/vec2(.021,.0068));
  float near=resolved(.0068,px),h=hash12(cell);
  float text=step(q.x,.2+.6*fract(h*7.))*step(.52,h)*step(.36,q.y)*step(q.y,.7);
  float lit=hash12(floor(st/vec2(.063,.0408)));
  vec3 tone=lit>.86?vec3(.8,.34,.07):lit>.4?vec3(.42,.52,.56):vec3(.1,.36,.5);
  s.emit=(vec3(.011,.018,.025)+tone*mix(.13,text,near)*(.3+.7*fract(lit*5.)))*mix(1.2,.35,nightTime());
}
// Windows of houses that are baked models: after dark somebody is at home behind every
// second one, as long as the block has power. All panes of a part go together.
void litPane(inout Surface s){
  vec3 middle=w-turned(local);
  float home=hash12(floor(middle.xz*2.+middle.y*5.3)+.5),tone=fract(home*17.);
  float glow=climate.x*lampLevel()*mix(1.,.6,nightTime())*mix(1.,.45,hour.y);
  s.emit=mix(vec3(1.,.6,.27),vec3(1.,.78,.5),tone)*step(.46,home)*(.75+.5*tone)*1.7*glow*mains(w.xz);
}
// Machined rings around the axle. The pads keep them bright, the rest rusts.
void turnedDisc(inout Surface s,float blot,float px){
  vec3 m=abs(face);
  vec3 q=local*(m.y>max(m.x,m.z)?vec3(1.,0.,1.):m.x>m.z?vec3(0.,1.,1.):vec3(1.,1.,0.));
  float r=length(q),swept=smoothstep(.8,.95,max(m.x,max(m.y,m.z)));
  float line=(grain3(vec3(r*820.,0.,3.)).x-.5)*resolved(.002,px),band=(grain3(vec3(r*170.,0.,9.)).x-.5)*resolved(.01,px);
  relief(s,q/max(r,1e-3)*(line*.3+band*.2)*swept);
  s.albedo*=1.+(line*.5+band*.7)*swept;
  s.rough+=band*.25;
  coat(s,vec3(.115,.05,.026),.88,(1.-swept)*smoothstep(.25,.5,blot));
  if(swept<.5)s.metal=0.;
}
// Seats: leather with pores, creases and a stitched seam beside every edge of a
// cushion, or cloth. The colour of the car picks one of three trims.
void upholstered(inout Surface s,bool leather,float blot,float edge,float px){
  float kind=fract(dot(tint.rgb,vec3(31.7,17.3,53.9)));
  if(leather){
    s.albedo*=kind<.55?vec3(1.):kind<.78?vec3(4.6,4.4,4.2):vec3(8.4,4.3,2.1);
    vec4 fold=speck(local*vec3(47.,39.,47.)+3.);
    float crease=smoothstep(.09,.0,abs(fold.x-.5))*smoothstep(.45,.7,blot)*resolved(.02,px);
    s.albedo*=1.-.45*crease;
    relief(s,fold.yzw*sign(fold.x-.5)*.05*crease);
    s.rough+=.1*(blot-.5)-.1*edge;
    s.albedo*=1.+.5*edge;
  }else s.albedo*=kind<.5?vec3(1.):kind<.8?vec3(2.6,2.4,2.1):vec3(.7,.95,1.6);
  vec2 wide=vec2(length(vec2(dFdx(uv.x),dFdy(uv.x))),length(vec2(dFdx(uv.y),dFdy(uv.y))));
  vec2 rim=min(uv,1.-uv)/max(wide,vec2(1e-6))*px;
  float away=min(rim.x,rim.y),seam=lineAA(abs(away-.016),.0012,px)*resolved(.006,px);
  if(min(uv.x,uv.y)<0.||max(uv.x,uv.y)>1.)seam=0.;
  float run=rim.x<rim.y?dot(local,vec3(1.))*.8:dot(local,vec3(1.,-1.,1.))*.8;
  float stitch=lineAA(abs(away-.0205),.0009,px)*step(.35,fract(run/.0062))*resolved(.005,px)*step(1e-4,seam+away);
  s.albedo*=1.-.7*seam;
  s.ao*=1.-.5*seam;
  if(min(uv.x,uv.y)>=0.&&max(uv.x,uv.y)<=1.)s.albedo=mix(s.albedo,vec3(.2,.19,.17),stitch*.8);
}
// Year rings drawn out along the grain, and fibres between them.
void timbered(inout Surface s,bool painted,float cloud,float edge,float px){
  vec3 way=grainWay(),aside=normalize(cross(abs(way.y)>.9?vec3(1.,0.,0.):vec3(0.,1.,0.),way)),top=cross(way,aside);
  vec3 q=vec3(dot(local,aside),dot(local,top),dot(local,way));
  float wave=grain3(vec3(q.xy*11.,q.z*1.4)).x,ring=abs(fract((q.x+q.y*.7)*88.+wave*7.)-.5)*2.;
  float near=resolved(.0115,px),close=resolved(.005,px);
  float fibre=close>0.?mix(.5,grain3(vec3(q.xy*340.,q.z*9.)).x,close):.5;
  vec3 grown=mix(vec3(.3,.172,.083),vec3(.17,.086,.039),mix(.5,smoothstep(.3,.95,ring),near))*(.6+.8*fibre)*(.8+.4*cloud);
  if(painted){
    // Paint sinks into the fibres and splits along them.
    float split=smoothstep(.7-.35*edge,.78-.35*edge,fibre*.6+cloud*.4+edge*.25)*close;
    s.albedo=mix(min(base,vec3(.72))*(.8+.4*fibre)*(.92+.16*cloud),grown*vec3(.9,.95,1.05),split);
  }else s.albedo=mix(grown,vec3(.21,.195,.17)*(.7+.6*fibre),.35*max(N.y,0.));
  relief(s,aside*(fibre-.5)*.22*close);
  s.rough+=(fibre-.5)*.25;
}
${natureGLSL}
void finishSurface(inout Surface s,int f){
  if(isCharred()){
    if(f==${F.CLEAR})discard;
    // The printed rim of a windscreen goes with the pane.
    if(id==8.)burstPane(s);
    else charred(s);
    // Straw and wood have nothing that could rust: black, and grey where the ash lies.
    if(f==${F.STRAW}||f==${F.WOOD}||f==${F.BARK}||f==${F.BARK_SMOOTH})s.albedo=vec3(dot(s.albedo,vec3(.12,.2,.25)));
    return;
  }
  float px=pixelSize(),open=cavity;
  vec4 look=finishLook[f],feel=finishFeel[f];
  vec4 cloud=speck(local*vec3(2.9,3.7,3.1)+float(f)*3.7),blot=speck(local*vec3(23.,19.,23.)+9.);
  float near=feel.z>0.?resolved(1.6/feel.y,px):0.,soil=feel.w;
  vec4 fine=near>0.?speck(local*feel.y):vec4(.5,0.,0.,0.);
  float edge=smoothstep(35.,150.,turnsOut())*resolved(.022,px);
  s.albedo=look.rgb*(.88+.24*cloud.x);
  // On bare metal the same unevenness shows as dark clouds in the reflections.
  s.rough=look.a*(feel.x>.5?.95+.1*blot.x:.86+.28*blot.x);
  s.metal=step(.5,feel.x);
  s.f0=min(feel.x,.1);
  relief(s,fine.yzw*feel.z*near);
  if(f>=${F.FUR}){natureSurface(s,f,cloud.x,blot.x,edge,open,px);return;}
  vec2 lines=vec2(0.),cloth=vec2(0.);
  // Plane of the pattern. Walls keep theirs in the city, so courses line up.
  bool still=mover<.5&&device<.5&&f>=${F.CONCRETE};
  vec2 st;vec3 t,b;
  ownPlane(still?w:local,abs(still?N:face),st,t,b);
  vec3 print=finishPhoto[f];
  if(print.x>=0.){
    float rough=s.rough;
    pbr(s,int(print.x),st*print.y,still?t:turned(t),still?b:turned(b),print.z);
    s.rough=mix(rough,s.rough,.6);
  }
  if(f>=${F.TINT}&&f<=${F.SAND}){
    if(f==${F.TINT})s.albedo=min(base,vec3(.72))*(.9+.2*cloud.x);
    if(mover>.5&&(f>=${F.OLIVE}||f==${F.TINT}&&isArmy()))armyPaint(s,cloud,px);
    // Away from its edges paint hardly chips, and an older coat shows below.
    // What stands still keeps its flat sides whole: a wall indoors is no lorry.
    else wornPaint(s,edge,mover>.5?-.07:-.18,mix(vec3(.21,.2,.185),s.albedo*1.5+.012,.6),px);
  }else switch(f){
    case ${F.RUBBER}:
      // Old rubber blooms: a grey veil that hands and wind have wiped off edges.
      s.albedo+=vec3(.02,.0195,.0185)*smoothstep(.35,.75,cloud.x*.6+blot.x*.4)*(1.-edge);
      s.rough-=.14*edge;
      break;
    case ${F.PLASTIC}:
      // The sun bleaches what faces up. Pores of the mould stay dark.
      s.albedo=mix(s.albedo,vec3(.042,.0415,.041),max(N.y,0.)*(.2+.6*cloud.x))*(1.+(fine.x-.5)*near*.9);
      s.rough-=.1*edge;
      break;
    case ${F.GAP}:
      s.ao*=.3;
      break;
    case ${F.TYRE}:
      tyreRubber(s,open,px);
      break;
    case ${F.CHROME}:
      // Wiped, not washed: smears, and pits where salt has stood in a corner.
      s.rough+=.12*smoothstep(.55,.85,blot.x)*(.4+cloud.x);
      s.albedo*=1.-.6*smoothstep(.72,.8,speck(local*410.).x+.2*smoothstep(.8,.3,open)-.05)*resolved(.004,px);
      break;
    case ${F.ALUMINIUM}:
      lines=vec2(620.,.2);
      s.rough-=.08*edge;
      break;
    case ${F.STEEL}:
      s.rough+=.07*(cloud.x-.4);
      s.albedo*=mix(vec3(.9,.885,.87),vec3(1.03),smoothstep(.3,.7,blot.x));
      lines=vec2(210.,.06);
      coat(s,vec3(.13,.058,.03),.85,.5*smoothstep(.55,.25,open+(blot.x-.5)*.4));
      break;
    case ${F.DARK_STEEL}:
      // Cast skin, polished to bright steel wherever something slides over it.
      s.albedo=mix(s.albedo*(1.+(fine.x-.5)*near*.6),vec3(.42,.41,.395),edge*(.3+.4*blot.x));
      s.rough=mix(s.rough,.3,edge);
      break;
    case ${F.GALVANISED}:
      zinc(s,local,cloud.x,px);
      break;
    case ${F.BRASS}:
    case ${F.COPPER}:
      s.albedo*=mix(vec3(1.),vec3(.34,.27,.24),clamp(smoothstep(.35,.75,cloud.x)*.6+smoothstep(.85,.4,open)*.7-edge,0.,.9));
      s.rough+=.22*smoothstep(.35,.75,cloud.x)*(1.-edge);
      break;
    case ${F.PATINA}:{
      float run=.6*grain3(vec3(local.x*31.,local.y*2.3,local.z*31.)).x+.4*speck(local*71.).x;
      s.albedo=mix(s.albedo*vec3(1.15,1.08,1.05),vec3(.07,.135,.105),smoothstep(.38,.7,run))*(.8+.4*fine.x);
      coat(s,vec3(.05,.031,.02),.5,clamp(edge*.75+smoothstep(.6,.72,run*.5+blot.x*.5)*.6,0.,.85));
      break;}
    case ${F.RUSTY}:
      s.albedo*=.45+1.05*blot.x;
      s.albedo=mix(s.albedo,vec3(.05,.027,.019),smoothstep(.5,.75,cloud.x)*.7);
      break;
    case ${F.DISC}:
      turnedDisc(s,blot.x,px);
      break;
    case ${F.REFLECTOR}:{
      // Cushions pressed into the bowl. Each throws its own picture of the bulb.
      vec3 q=local*96.,c=fract(q)-.5;
      float seen=resolved(.0104,px);
      relief(s,(c*1.05+(vec3(hash13(floor(q)),hash13(floor(q)+7.),hash13(floor(q)+13.))-.5)*.35)*seen);
      vec3 rim=abs(c)*(1.-abs(face)*.9);
      s.albedo*=1.-.55*seen*smoothstep(.42,.49,max(rim.x,max(rim.y,rim.z)));
      s.rough=mix(.2,.05,seen);
      s.ao=mix(1.,s.ao,.5);
      break;}
    case ${F.CLEAR}:{
      // Some pixels are a dim mirror, more of them at a flat angle. The rest
      // shows what lies behind. The temporal filter blends the two.
      float share=.2+.7*pow(1.-clamp(abs(dot(N,V)),0.,1.),4.);
      if(quality<.5||ign(gl_FragCoord.xy,frameIndex)>share)discard;
      s.albedo=look.rgb*mix(.42,.85,smoothstep(.35,.9,share));
      s.rough=.03;
      s.ao=1.;
      return;}
    case ${F.RED_LENS}:
    case ${F.AMBER_LENS}:
      lensPrisms(s,st,t,b,px);
      s.rough=.05;
      s.ao=mix(1.,s.ao,.6);
      break;
    case ${F.SCREEN}:
      paintedScreen(s,st,px);
      break;
    case ${F.WINDOW}:
      if(mover<.5&&device<.5)litPane(s);
      break;
    case ${F.LEATHER}:
    case ${F.CLOTH}:
      upholstered(s,f==${F.LEATHER},blot.x,edge,px);
      if(f==${F.CLOTH})cloth=vec2(.0019,.3);
      break;
    case ${F.CARPET}:
      s.albedo*=1.+(fine.x-.5)*1.5*near+(blot.x-.5)*.6;
      break;
    case ${F.CANVAS}:
      // Heavy cloth hangs in folds between its bows and pales on the ridges.
      s.albedo=mix(s.albedo,base*(.88+.24*cloud.x),.62);
      relief(s,cloud.yzw*vec3(.16,.05,.16)+blot.yzw*.03);
      s.albedo*=.8+.4*smoothstep(.3,.7,cloud.x)+edge*.2;
      cloth=vec2(.0024,.3);
      break;
    case ${F.ROPE}:{
      vec3 way=grainWay();
      float twist=fract(dot(local,way)/.034+(length(dFdx(uv))>0.?uv.y*3.:0.)),seen=resolved(.03,px);
      float strand=sin(twist*3.1415927);
      s.albedo*=mix(1.,.35+.8*strand,seen)*(.85+.3*fine.x);
      s.ao*=mix(1.,.5+.5*strand,seen);
      relief(s,way*(twist-.5)*.9*seen);
      break;}
    case ${F.WOOD}:
    case ${F.WOOD_TINT}:
      timbered(s,f==${F.WOOD_TINT},cloud.x,edge,px);
      break;
    case ${F.TILE}:{
      vec2 q=st/.1,c=abs(fract(q)-.5);
      float joint=lineAA(.5-max(c.x,c.y),.022,px/.1),h=hash12(floor(q));
      s.albedo*=.9+.2*h;
      relief(s,(t*(h-.5)+b*(fract(h*9.)-.5))*.012);
      coat(s,vec3(.2,.19,.17),.9,joint);
      s.ao*=1.-.5*joint;
      break;}
    case ${F.LEAF}:
      s.albedo*=mix(vec3(.75,.8,.7),vec3(1.35,1.2,1.),blot.x);
      if(mover<.5)s.kind=1;
      break;
    case ${F.LAMP}:
      s.emit=vec3(1.,.95,.86)*mix(3.4,8.,max(climate.x,climate.y*.6));
      break;
    default:
      break;
  }
  if(lines.x>0.)brushed(s,grainWay(),lines.x,lines.y,px);
  if(cloth.x>0.)woven(s,st,t,b,cloth.x,cloth.y,px);
  if(still){
    // Rain draws soot down the walls and leaves the tops of ledges dark.
    float run=grain3(vec3(w.x*6.1,w.y*.5,w.z*6.1)).x;
    s.albedo*=1.-.26*smoothstep(.5,.85,run)*(1.-abs(N.y))-.2*smoothstep(.4,.9,N.y)*cloud.x;
  }
  soiled(s,open,soil,cloud.x,blot.x);
}
`
