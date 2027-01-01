import {DAM,boxOf} from '../../game/reservoir-shapes.js'
import {CREST,RADIUS,ROWS,SIDE,STEP} from '../../game/reservoir-plan.js'

// The concrete of Stillwater Dam: cast lift by lift between boards, darkened by the
// water that runs down from the crest for sixty years, white where lime comes out
// of the joints, green at the foot. The number of a part (`seed`) says which block of
// the arch it is, and its fraction how badly it is cracked, see damCode() in
// game/reservoir-shapes.js. Everything is measured round the axis of the arch, so
// nothing breaks off at the edge of a block.
const rows=ROWS.length-1,f=v=>v.toFixed(3)
const boxes=Array.from({length:rows},(_,r)=>boxOf(r).p)

export const damGLSL=`
const vec2 damBlock[${rows}]=vec2[${rows}](${boxes.map(p=>`vec2(${f(p.y)},${f(p.z)})`).join(',')});
const float damLift[${rows+1}]=float[${rows+1}](${ROWS.map(f).join(',')});
bool damPart(float code){return id==1.&&code>=${DAM}.&&code<${DAM+rows*(2*SIDE+1)}.;}

// Distance to the nearest crack of a net of them, in metres. Two cells of noise that
// meet draw a line that wanders like one in concrete.
float crackNet(vec2 p,float size){
  vec2 q=p/size,i=floor(q),g=q-i;
  float a=9.,b=9.;
  for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){
    vec2 c=vec2(float(x),float(y)),h=c+hash22(i+c)*.86-g;
    float d=dot(h,h);
    if(d<a){b=a;a=d;}else if(d<b)b=d;
  }
  return (sqrt(b)-sqrt(a))*size*.5;
}
void damSurface(inout Surface s){
  float code=mod(seed,1024.)-${DAM}.,hurt=fract(code),n=floor(code),column=floor(n/${rows}.),row=n-column*${rows}.;
  vec2 at=damBlock[int(row+.5)];
  vec3 P=local+vec3(0.,at.x,at.y);
  float r=length(P.xz),turn_=atan(P.x,-P.z),angle=turn_+(column-${SIDE}.)*${STEP.toFixed(6)},px=pixelSize();
  vec3 radial=vec3(P.x,0.,P.z)/r,round=vec3(-radial.z,0.,radial.x);
  float facing=dot(face,radial),height=P.y;
  if(abs(facing)<.55){
    // The core, where a block has broken out: stones in grey paste.
    vec4 rough=speck(local*2.3),fine=speck(local*11.);
    float stone=smoothstep(.52,.60,fine.x*.7+rough.x*.3);
    s.albedo=mix(vec3(.30,.285,.26),vec3(.21,.185,.16),stone)*(.55+.6*rough.x);
    s.rough=.93;
    relief(s,rough.yzw*.34+fine.yzw*.20*resolved(.09,px));
    return;
  }
  float x=angle*${f(RADIUS)},photos=3.;
  vec2 m=vec2(x,height)/photos;
  float along=${f(RADIUS)}/(r*photos);
  vec2 dx=vec2(dot(round,dFdx(local))*along,dFdx(local).y/photos),dy=vec2(dot(round,dFdy(local))*along,dFdy(local).y/photos);
  vec3 c=textureGrad(pbrColor,vec3(m,float(CONCRETE)),dx,dy).rgb/max(pbrMean[CONCRETE].rgb,vec3(.01));
  vec4 d=textureGrad(pbrDetail,vec3(m,float(CONCRETE)),dx,dy);
  vec3 seat=vec3(x,height,facing*3.);
  float broad=grain3(seat*vec3(.052,.041,1.)).x,slow=grain3(seat*vec3(.17,.012,1.)+7.).x;
  float run=slow*.36+grain3(seat*vec3(.62,.022,1.)+3.).x*.38+mix(.5,grain3(seat*vec3(2.3,.05,1.)).x,resolved(.4,px))*.26;
  float below=max(${f(CREST)}-height,0.);
  // Lifts of a metre and a half, boards within them, and wide joints between the blocks.
  float lift=height/1.6,day=floor(lift),edge=min(fract(lift),1.-fract(lift))*1.6;
  float bay=x/${f(RADIUS*STEP)}+.5,seam=min(fract(bay),1.-fract(bay))*${f(RADIUS*STEP)};
  float board=abs(fract(height/.2)-.5)*.2,joint=lineAA(edge,.022,px)*resolved(.9,px);
  float pour=(hash12(vec2(day,3.))-.5)*.16+(hash12(vec2(day,floor(bay)))-.5)*.12;
  vec3 tone=base*mix(vec3(1.),c,.8)*(.80+.36*broad)*(1.+pour);
  tone*=1.-.10*resolved(.2,px)*smoothstep(.02,.0,board);
  s.rough=clamp(d.b+.10,.5,1.);
  // Water that comes over the crest and out of the joints leaves its way in black.
  float reach=9.+46.*slow*slow,streak=smoothstep(.42,.64,run)*(.24+.76*exp(-below/reach));
  s.albedo=mix(tone,tone*vec3(.34,.33,.30),streak*.82);
  float weep=smoothstep(.55,.8,hash12(vec2(floor(bay+.5),floor(height/6.4+.4))))*exp(-seam*seam*1.9)*smoothstep(.40,.62,grain3(seat*vec3(1.4,.09,1.)+21.).x);
  s.albedo=mix(s.albedo,vec3(.55,.54,.50),weep*.62*step(facing,0.));
  s.albedo*=1.-.42*clamp(joint+.95*lineAA(seam,.05,px),0.,1.);
  if(facing>0.){
    // Against the lake: a dark band where the level goes up and down.
    float wet=smoothstep(28.3,25.6,height+1.1*(run-.5));
    s.albedo*=mix(vec3(1.),vec3(.44,.46,.40),wet);
    s.rough=mix(s.rough,.5,wet);
  }else{
    float moss=smoothstep(13.,1.,height)*smoothstep(.40,.62,broad*.55+run*.45);
    s.albedo=mix(s.albedo,vec3(.060,.082,.036)*(.6+.8*c.r),moss*.72);
  }
  vec2 tilt=-(d.rg*2.-1.)*.6*resolved(.3,px);
  s.f0=.04;
  vec3 slope=round*tilt.x+vec3(0.,tilt.y,0.);
  slope.y+=.35*resolved(.9,px)*smoothstep(.05,.0,edge)*(fract(lift)<.5?1.:-1.);
  // A block that is cracked alone shows it in its middle, not up to a ruler's edge.
  float rim=min(seam,min(height-damLift[int(row+.5)],damLift[int(row+1.5)]-height));
  hurt*=smoothstep(-.3,1.5,rim+.9*(broad-.5)+1.3*hurt*hurt);
  if(hurt>.01){
    // Cracks wander over the block, open up and let the water through.
    vec2 q=vec2(x,height)+(vec2(grain3(seat*.31).x,grain3(seat*.31+9.).x)-.5)*3.2;
    float wide=.008+.085*hurt*hurt,shown=smoothstep(.0,.35,hurt);
    float net=crackNet(q,3.7),small=crackNet(q*1.03+31.,1.35)+.02*(1.-hurt);
    float main=lineAA(net,wide,px)*shown,fine=lineAA(small,wide*.4,px)*smoothstep(.3,.8,hurt)*resolved(.5,px);
    float gone=smoothstep(.60,.72,grain3(seat*.9+5.).x+.22*hurt)*smoothstep(.45,1.,hurt);
    s.albedo=mix(s.albedo,vec3(.33,.31,.28)*(.6+.5*c.r),gone*.8);
    // What runs out of them darkens and wets the wall below.
    float wet=smoothstep(.9,.0,crackNet(vec2(q.x,q.y*.22),3.7))*smoothstep(.25,.8,hurt)*step(facing,0.);
    s.albedo*=1.-.45*wet;
    s.rough=mix(s.rough,.24,wet);
    s.albedo=mix(s.albedo,vec3(.012,.011,.010),max(main,fine*.8));
    s.ao*=1.-.6*main;
    slope+=round*(grain3(seat*.9+5.).y)*gone*.5;
  }
  relief(s,slope);
}
`
