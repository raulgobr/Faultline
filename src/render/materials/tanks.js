import {RUNS} from '../../game/areas/refinery-shapes.js'

// The wall of an oil tank: painted steel like any other, and the rust that rain
// has drawn out of it. A run starts under the rim, at a seam or at a bolt below
// one. There it is narrow and dark, and it fades on its way down. The number of the
// part (`seed`) says which wall it is, see weathered() in refinery-tanks.js.
export const tanksGLSL=`
vec3 runDice(vec3 p){return vec3(hash13(p),hash13(p.yzx+17.3),hash13(p.zxy+31.7));}
// How much of one run shows at a point, 0 to 1. \`at\` is measured in metres from the
// middle of its column and from the foot of the wall. A run that is narrower than a
// pixel gets as wide as one and as much paler, so that nothing flickers far away.
float rustRun(vec2 at,float from,float reach,vec3 dice,float pitch,float px){
  float down=from-at.y,t=down/reach;
  if(t<=0.||t>=1.)return 0.;
  float thin=mix(.035,.15,dice.z*dice.z)*(.65+.5*t),wide=max(thin,px*.9);
  float aside=abs(at.x-(dice.y-.5)*.5*pitch-.03*sin(at.y*1.7+dice.x*40.));
  return (1.-smoothstep(wide*.15,wide,aside))*thin/wide*(1.-t)*(1.-t)*smoothstep(0.,.05+px,down);
}
void tankSurface(inout Surface s){
  metalSurface(s);
  vec3 radial=vec3(local.x,0.,local.z)/max(length(local.xz),.01);
  if(dot(face,radial)<.72)return;
  float px=pixelSize(),much=fract(seed),code=floor(seed)-${RUNS}.;
  bool banded=code>=512.;
  if(banded)code-=512.;
  bool quarter=code>=256.;
  if(quarter)code-=256.;
  // Whole columns on every wall, one run at most in each: none is cut at a joint.
  float arc=size.x*(quarter?.7853982:.3926991),cells=max(1.,floor(arc/.9)),pitch=arc/cells;
  float along=(atan(local.x,local.z)*size.x*.5/arc+.5)*cells,column=clamp(floor(along),0.,cells-1.);
  vec2 at=vec2((along-column-.5)*pitch,local.y+size.y*.5);
  // The longest come from the rim, or from the lower edge of a painted band.
  float rim=size.y-(banded?2.3:.24),rust=0.,course=size.y/6.;
  // The sheets of a course are joined between those of the next. No two of them came
  // from the same melt, and dirt stays on the welds.
  float tier=floor(at.y/course),turns=atan(local.x,local.z)*size.x*.5/arc*2.+.5*mod(tier,2.),sheet=hash12(vec2(floor(turns)+code*3.7,tier*5.+code));
  float weld=max(lineAA(abs(fract(at.y/course+.5)-.5)*course,.022,px),lineAA(abs(fract(turns+.5)-.5)*arc*.5,.018,px));
  s.albedo*=(.90+.17*sheet)*(1.-.30*weld)*(1.-.16*smoothstep(.45,0.,fract(at.y/course)*course)*step(.5,tier));
  s.rough=clamp(s.rough+.14*(sheet-.5),.2,1.);
  vec3 dice=runDice(vec3(column,code,1.));
  if(dice.x<much)rust=(.55+.45*fract(dice.x*61.))*rustRun(at,rim,mix(1.2,size.y*.75,pow(fract(dice.y*29.),2.)),dice,pitch,px);
  for(int i=0;i<2;i++){
    float row=ceil(at.y/course)+float(i),from=row*course;
    if(from>rim)break;
    dice=runDice(vec3(column,code+7.,row));
    if(dice.x>much*.55)continue;
    if(dice.x<much*.2)from-=.15+1.3*fract(dice.z*23.);
    rust=max(rust,(.4+.5*fract(dice.x*61.))*rustRun(at,from,mix(.5,4.,pow(fract(dice.y*29.),2.)),dice,pitch,px));
  }
  if(rust<=0.)return;
  rust=clamp(rust*(.55+.75*grain3(vec3(at.x*9.,at.y*1.3,code+column*3.)).x),0.,1.)*.85;
  vec3 stain=mix(vec3(.300,.150,.072),vec3(.115,.047,.022),rust)*mix(.55,1.,smoothstep(.08,.45,luma(base)));
  coat(s,stain,.86,rust);
  s.metal*=1.-rust;
}
`
