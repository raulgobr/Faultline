import {FINISH as F} from '../../game/finishes.js'
import {coatsGLSL} from './coats.js'
import {isBird} from './plumage.js'
import {isHide} from './sealife.js'

// What lives and grows: hides, feathers, bark, rock, straw, snow and what a
// forest fire leaves. The rows are those of the tables in finishes.js. Nearly
// all of them wear the colour of their part, so one model makes many animals.
export const natureLooks={
  [F.FUR]:        {colour:[.3,.3,.3],rough:.86,mirror:.03,soil:0},
  [F.WOOL]:       {colour:[.6,.57,.5],rough:.95,mirror:.03,soil:0},
  [F.FEATHER]:    {colour:[.3,.3,.3],rough:.7,mirror:.035,soil:0},
  [F.HORN]:       {colour:[.2,.16,.11],rough:.42,mirror:.045,soil:0},
  [F.WET_HIDE]:   {colour:[.1,.11,.12],rough:.15,mirror:.045,soil:0},
  [F.BARK]:       {colour:[.17,.13,.1],rough:.93,mirror:.03,soil:0},
  [F.BARK_SMOOTH]:{colour:[.3,.3,.27],rough:.82,mirror:.03,soil:0},
  [F.BARK_BIRCH]: {colour:[.6,.58,.53],rough:.72,mirror:.035,soil:0},
  [F.NEEDLES]:    {colour:[.03,.07,.025],rough:.6,soil:0},
  [F.MOSS]:       {colour:[.075,.11,.022],rough:.96,mirror:.02,soil:0},
  [F.STRAW]:      {colour:[.5,.38,.16],rough:.8,mirror:.035,soil:0},
  [F.ROCK]:       {colour:[.27,.265,.25],rough:.88,soil:0},
  [F.SNOW]:       {colour:[.8,.84,.88],rough:.62,mirror:.025,soil:0},
  [F.CHARCOAL]:   {colour:[.014,.013,.013],rough:.72,soil:0},
  [F.GLOW]:       {colour:[.8,.8,.8],rough:.3,soil:0}
}
export const natureGLSL=`
// A vein where the noise passes its middle: cracks in bark, clefts in rock.
float vein(float n){return 1.-abs(n*2.-1.);}
void hairy(inout Surface s,vec3 own,vec3 q,vec3 aside,float cloud,float facing,float px){
  // Strokes of single hairs up close and tufts of them a little farther away.
  float hair=(grain3(vec3(q.xy*620.,q.z*48.)).x-.5)*resolved(.0034,px),tuft=(grain3(vec3(q.xy*74.,q.z*17.)).x-.5)*resolved(.028,px);
  s.albedo=own*(.86+.28*cloud)*(1.+hair*.9+tuft*.75)*(1.+.28*max(-face.y,0.));
  relief(s,aside*(hair*.4+tuft*.32));
  s.ao*=1.-.6*max(-tuft,0.);
  // Hair that stands against the light glows along the outline.
  s.albedo+=own*.4*pow(1.-facing,3.);
}
void woolly(inout Surface s,vec3 own,vec3 at,float cloud,float px){
  // Locks that lie side by side, with narrow clefts between them.
  vec4 small=speck(at*170.),curl=speck(at*58.+small.yzw*.22);
  float seen=resolved(.017,px),cleft=smoothstep(.62,.97,vein(curl.x)),turn=curl.x>.5?1.:-1.;
  s.albedo=own*(.88+.24*cloud)*mix(1.,(1.08-.36*cleft)*(.92+.16*small.x),seen);
  s.ao*=mix(1.,1.04-.42*cleft,seen);
  relief(s,(curl.yzw*turn*.46+small.yzw*.15*resolved(.006,px))*seen);
  coat(s,vec3(.13,.1,.06),.95,.45*smoothstep(.1,-.8,face.y)*(.5+cloud));
}
void feathered(inout Surface s,vec3 own,vec3 q,vec3 way,vec3 aside,float cloud,float px){
  // Vanes lie over each other like tiles on a roof, each with a rim and a quill.
  vec2 cell=vec2(q.x+q.y,q.z)/vec2(.017,.026);
  cell.x+=.5*mod(floor(cell.y),2.);
  vec2 c=fract(cell)-.5;
  float seen=resolved(.017,px),rim=smoothstep(.26,.5,length(vec2(c.x,max(c.y+.12,0.))));
  float barb=(grain3(vec3(q.xy*900.,q.z*300.)).x-.5)*resolved(.003,px);
  s.albedo=own*(.9+.2*cloud)*(1.-.32*rim*seen)*(1.+barb*.5)*(1.+.2*(hash12(floor(cell))-.5)*seen);
  s.albedo*=1.+.25*lineAA(abs(c.x),.035,px/.017)*seen;
  relief(s,(way*(c.y*.5)+aside*c.x*.3)*seen);
  s.rough-=.12*(1.-rim)*seen;
}
void barky(inout Surface s,vec3 own,vec3 q,vec3 way,vec3 aside,vec3 top,float cloud,float blot,float px){
  // Plates that grew apart: long clefts, and flakes on what stands out.
  float wide=resolved(.055,px),close=resolved(.009,px);
  vec4 flake=grain3(vec3(q.xy*118.,q.z*41.)),plate=grain3(vec3(q.xy*29.,q.z*6.3)+flake.yzw*.12);
  float cleft=smoothstep(.66,.95,vein(plate.x)),turn=plate.x>.5?1.:-1.;
  // Clefts too small to see darken the whole, and the ridges between them still show.
  float ridge=smoothstep(.30,.72,grain3(vec3(q.xy*8.3,q.z*1.15)).x)*resolved(.20,px);
  s.albedo=own*(.78+.44*cloud)*(1.+(flake.x-.5)*1.1*close)*(.70+.34*ridge);
  s.albedo*=1.-.56*mix(.24,cleft,wide);
  s.ao*=1.-.45*mix(.24,cleft,wide);
  relief(s,(aside*plate.y+top*plate.z+way*plate.w*.25)*turn*.62*wide+(aside*flake.y+top*flake.z)*.2*close);
  // Moss keeps to the side that the sun never sees.
  coat(s,vec3(.075,.105,.025),.96,.75*smoothstep(.1,.8,-N.z)*smoothstep(.45,.65,blot*.5+cloud*.5)*(1.-.6*cleft));
}
void birchBark(inout Surface s,vec3 q,vec3 aside,float cloud,float blot,float px){
  // White paper with dark pores across, black and rough where it has burst.
  float pores=smoothstep(.69,.75,grain3(vec3(q.xy*13.,q.z*92.)).x)*resolved(.011,px);
  float burst=smoothstep(.63,.7,grain3(vec3(q.xy*5.3,q.z*3.1)).x*.8+blot*.2);
  float peel=smoothstep(.56,.62,grain3(vec3(q.xy*7.,q.z*24.)).x)*resolved(.04,px);
  s.albedo=mix(vec3(.64,.62,.57),vec3(.58,.44,.33),peel*.4)*(.82+.32*cloud);
  s.albedo=mix(s.albedo,vec3(.035,.032,.03),max(pores*.85,burst*(.75+.25*blot)));
  s.rough=mix(s.rough,.95,burst);
  relief(s,aside*(blot-.5)*burst*.6);
}
void rocky(inout Surface s,vec3 own,vec3 at,float cloud,float blot,float edge,float px){
  // Nothing grows on rock that has just been broken: parts with the number 280.
  float aged=step(.5,abs(mod(seed,1024.)-280.));
  vec4 big=speck(at*1.7),mid=speck(at*7.3),small=speck(at*33.),sand=speck(at*150.);
  float near=resolved(.03,px),close=resolved(.0065,px);
  float cleft=(.2+.8*aged)*smoothstep(.9,.99,vein(speck(at*vec3(1.3,2.9,1.3)+mid.x*.22).x))*resolved(.09,px);
  s.albedo=own*(.58+.5*big.x+.34*mid.x)*(1.+(small.x-.5)*.6*near+(sand.x-.5)*.7*close);
  s.albedo*=1.-.7*cleft;
  s.ao*=1.-.6*cleft;
  relief(s,mid.yzw*.26+small.yzw*.2*near+sand.yzw*.12*close);
  s.albedo=mix(s.albedo,s.albedo*1.5+.02,edge*.5);
  // Lichen: crusts of a hand's breadth at most, grey-green and now and then orange.
  coat(s,mix(vec3(.30,.32,.24),vec3(.36,.225,.075),smoothstep(.70,.74,cloud)),.95,aged*.5*smoothstep(.56,.68,blot)*smoothstep(.50,.60,mid.x)*smoothstep(.40,.58,small.y));
  coat(s,vec3(.07,.1,.022),.97,aged*.8*smoothstep(.55,.9,N.y)*smoothstep(.5,.66,cloud*.6+blot*.4));
}
void burntWood(inout Surface s,vec3 q,vec3 aside,vec3 way,float cloud,float blot,float px){
  // Cubes of charcoal with ash between them, and splits between whole plates. A part
  // in a warm colour still glows in there, in some places and not in others.
  vec4 cube=grain3(vec3(q.xy*58.,q.z*37.)+speck(q*31.).yzw*.55),plate=grain3(vec3(q.xy*13.,q.z*6.)+cube.yzw*.12);
  float seen=resolved(.022,px),wide=resolved(.08,px),hot=max(base.r-base.b*1.4,0.);
  float crack=smoothstep(.7,.95,vein(cube.x)),split=smoothstep(.80,.98,vein(plate.x));
  s.albedo=mix(vec3(.012,.0115,.0115),vec3(.032,.03,.029),blot)*(1.-.6*crack*seen)*(1.-.5*split*wide);
  coat(s,vec3(.24,.235,.225),.95,.55*smoothstep(.5,.75,cloud)*(.25+.75*max(N.y,0.))*(1.-split*wide));
  s.rough=mix(.5,.85,blot);
  relief(s,((aside*cube.y+way*cube.w)*seen+(aside*plate.y+way*plate.w)*wide)*.4);
  float live=.10+.90*smoothstep(.38,.72,cloud*.6+blot*.4),core=split*wide;
  s.emit=mix(vec3(1.,.20,.018),vec3(1.,.40,.08),core*core)*hot*live*(5.5*mix(.045,split,wide)+1.1*crack*seen*(1.-split));
}
${coatsGLSL}
void natureSurface(inout Surface s,int f,float cloud,float blot,float edge,float open,float px){
  // The grain follows the nearest axis of the part: a direction of its own for
  // every triangle would tear the pattern apart along their edges.
  // The animals of the water keep something else in their texture coordinates.
  vec3 run=${isHide}?vec3(1.,0.,0.):abs(grainWay()),way=run.y>=max(run.x,run.z)?vec3(0.,1.,0.):run.z>run.x?vec3(0.,0.,1.):vec3(1.,0.,0.);
  // The hair of an animal with a coat runs along its body or its leg, see coats.js.
  bool animal=f<=${F.WET_HIDE}&&dressed();
  if(animal)way=mod(seed,100.)>=50.?vec3(0.,1.,0.):vec3(0.,0.,1.);
  vec3 aside=way.zxy,top=way.yzx;
  // No two stones or trunks of one shape carry the same pattern.
  vec3 at=local+fract(seed*vec3(.37,.73,.19)+tint.rgb)*vec3(17.,23.,19.);
  vec3 q=vec3(dot(at,aside),dot(at,top),dot(at,way)),own=min(base,vec3(.82));
  float facing=clamp(abs(dot(V,N)),0.,1.);
  if(animal&&dress(s,own,f==${F.HORN},f==${F.WET_HIDE},q,px))return;
  switch(f){
    case ${F.FUR}:
      if(animal)sleek(s,own,q,aside,cloud,facing,px);
      else hairy(s,own,q,aside,cloud,facing,px);
      break;
    case ${F.WOOL}:woolly(s,own,at,cloud,px);break;
    case ${F.FEATHER}:
      // A bird that flies knows each of its feathers. Hens and ducks wear the common coat.
      if(${isBird})birdFeathers(s,own,cloud,px);
      else if(animal)plumed(s,own,q,way,aside,cloud,px);
      else if(${isHide})closeFeathers(s,own,q,way,aside,cloud,px);
      else feathered(s,own,q,way,aside,cloud,px);
      break;
    case ${F.HORN}:{
      float ring=(grain3(vec3(q.xy*28.,q.z*150.)).x-.5)*resolved(.007,px);
      s.albedo=own*(.8+.4*cloud)*(1.+ring*.7);
      relief(s,way*ring*.3);
      s.rough-=.14*edge;
      break;}
    case ${F.WET_HIDE}:
      if(${isHide}){hideSkin(s,own,cloud,blot,px);break;}
      s.albedo=mix(own,own*1.7+.11,smoothstep(.05,-.6,face.y))*(.92+.16*cloud);
      s.rough=.12+.1*blot;
      break;
    case ${F.BARK}:barky(s,own,q,way,aside,top,cloud,blot,px);break;
    case ${F.BARK_SMOOTH}:{
      float fold=(grain3(vec3(q.xy*7.,q.z*130.)).x-.5)*resolved(.008,px);
      s.albedo=own*(.86+.28*cloud)*(1.+fold*.35);
      relief(s,way*fold*.25);
      coat(s,vec3(.36,.39,.31),.95,.45*smoothstep(.6,.68,blot));
      coat(s,vec3(.07,.1,.025),.96,.6*smoothstep(.2,.8,-N.z)*smoothstep(.5,.7,cloud));
      break;}
    case ${F.BARK_BIRCH}:birchBark(s,q,aside,cloud,blot,px);break;
    case ${F.NEEDLES}:{
      float needle=(grain3(vec3(q.xy*520.,q.z*60.)).x-.5)*resolved(.004,px);
      s.albedo=own*mix(vec3(.72,.78,.7),vec3(1.32,1.2,.95),blot)*(.45+.6*open)*(1.+needle*.9);
      relief(s,aside*needle*.6);
      if(mover<.5)s.kind=1;
      break;}
    case ${F.MOSS}:{
      vec4 tuft=speck(at*85.);
      float seen=resolved(.012,px);
      s.albedo*=mix(vec3(.6,.75,.6),vec3(1.5,1.25,1.),blot)*(1.+(tuft.x-.5)*1.1*seen);
      relief(s,tuft.yzw*.5*seen);
      break;}
    case ${F.STRAW}:{
      float stalk=grain3(vec3(q.xy*250.,q.z*8.)).x-.5,seen=resolved(.0042,px);
      s.albedo=own*(.8+.4*cloud)*(1.+stalk*1.3*seen);
      s.ao*=1.-.7*max(-stalk,0.)*seen;
      relief(s,aside*stalk*.7*seen);
      break;}
    case ${F.ROCK}:rocky(s,own,at,cloud,blot,edge,px);break;
    case ${F.SNOW}:{
      vec4 drift=speck(at*4.7),grain=speck(at*240.);
      s.albedo*=1.03-.1*cloud;
      relief(s,drift.yzw*.07+grain.yzw*.16*resolved(.0045,px));
      break;}
    case ${F.CHARCOAL}:burntWood(s,q,aside,way,cloud,blot,px);break;
    case ${F.GLOW}:
      s.albedo=own;
      s.emit=own*mix(3.,7.,max(climate.x,climate.y*.6));
      break;
  }
}
`
