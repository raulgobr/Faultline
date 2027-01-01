import {KIND} from '../glsl.js'
import {frontWindGLSL} from '../nuke-wind.js'
import {FINISH as F} from '../../game/finishes.js'
import {STEPS,STEM} from '../../game/forest-mesh.js'
import {LOOK,CUT} from '../../game/forest-models.js'

// The trees of the mountain forest: material 9 (leaves) with a parameter of 8 and
// more. One mesh holds wood and twigs, see forest-mesh.js. What a tree says of
// itself, see treeParts() in forest-models.js:
//   parameter   8 + kind + 8*state, and a fraction that no two neighbours share
//   colour      of its crown from afar. The needles are painted in the mean colour
//               of their kind, see LOOK, and take this one instead
//   opacity     snow, or how far the fire has come, and where the tree is broken
// The vertex stage leaves these for the others in paneAxis: 1 for the stem, the
// snow or fire, the height of the break in metres above the middle.

const list=(names,row)=>names.map(row).join(',')
const linear=hex=>[16,8,0].map(k=>{const v=(hex>>k&255)/255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4})
const rgb=([r,g,b])=>`vec3(${[r,g,b].map(x=>x.toFixed(4))})`
const kinds=Object.values(LOOK)
export const forestSway=frontWindGLSL+`
float woodKind(){return mod(floor(seed),8.);}
float woodState(){return floor(seed/8.)-1.;}
void swayForest(){
  // A tree is round. Whatever depth its part gives, it is that of its width.
  local=position*dimensions.xyx;
  w=center.xyz+turn(local);
  // Two numbers in one byte: light in the upper half, the bough's step in the lower.
  float raw=floor(made.y+.5),lit=floor(raw/16.),step1=raw-16.*lit;
  float high=clamp(position.y+.5,0.,1.),reach=min(1.,2.*length(position.xz));
  bool stem=step1>${STEM-.5};
  cavity=lit/15.;
  float code=floor(tint.a*.25),amount=clamp((tint.a-4.*code)/.9,0.,1.),at=(mod(code,${CUT.BELOW}.)-1.)/${CUT.FINE}.;
  paneAxis=vec3(stem?1.:0.,amount,code<.5?-1e6:(at-.5)*size.y);
  // A bough goes with the part of the stem that carries it.
  if(!stem&&code>.5&&((step1+.5)/${STEPS}.<at)==(mod(code,${CUT.SAWN}.)<${CUT.BELOW}.)){w=center.xyz;return;}
  float state=woodState();
  if(finishId>.5){
    // Fire turns the bark into charcoal from the foot upwards.
    float front=state<.5?-1.:state>1.5?2.:amount*1.25;
    if(high<front){
      finishId=${F.CHARCOAL}.;
      tint.rgb=vec3(.93,.36,.08)*(state>1.5?amount*amount:.10+.55*smoothstep(.30,.0,front-high));
    }
  }
  // Gusts run over the whole wood, and each tree nods in its own time. Nothing
  // sways that lies on the ground.
  float upright=smoothstep(.86,.985,turn(vec3(0.,1.,0.)).y);
  if(upright<=0.)return;
  float gust=.55+.45*sin(time*.47-dot(center.xz,vec2(.023,.017)))*sin(time*.19+1.3);
  float nod=sin(time*1.13+dot(center.xz,vec2(.71,.43)));
  vec2 lean=vec2(.90,.43)*(.0062*size.y*high*high)*(gust+.45*nod*gust);
  if(!stem){
    float bough=sin(time*1.83+dot(w,vec3(.83,1.31,.67)))+.45*sin(time*3.1-dot(w,vec3(1.31,.7,-.95)));
    float twig=finishId>.5?0.:sin(time*7.1+dot(w,vec3(6.7,8.1,5.9)));
    lean+=vec2(.90,.43)*.022*reach*bough*gust;
    w.y+=(.030*reach*bough+.007*twig)*gust*upright;
  }
  if(hour.y>0.){
    // The gusts of weather.js.
    float gale=smoothstep(.08,.92,.5+.25*sin(time*.43)+.21*sin(time*1.13+1.7)+.12*sin(time*2.39+.4));
    float thrash=sin(time*3.3+dot(w,vec3(.41,.33,.37)))+.6*sin(time*5.7-dot(w,vec3(.93,.61,-.87)));
    lean+=vec2(.963,-.271)*hour.y*(high*high*size.y*(.012+.045*gale)+(stem?0.:.07*thrash*reach*(.35+gale)));
    if(!stem)w.y+=hour.y*.05*thrash*reach*(.4+gale)*upright;
  }
  if(shock.w>0.){
    vec2 blown=frontWind(w.xz)*size.y*high*(.35+.65*high)*(stem?1.:1.+.35*reach);
    lean+=blown;
    w.y-=.5*dot(blown,blown)/max(size.y,1.)*upright;
  }
  w.xz+=lean*upright;
}
`
// Shared by the picture and the shadows: what a break took away from the stem.
export const forestCut=`
bool brokenOff(){
  if(paneAxis.x<.5||paneAxis.z<-1e5)return false;
  float a=atan(local.z,local.x),code=floor(tint.a*.25);
  // Long teeth round the stem. The splinters inside are a piece of their own.
  float teeth=.5+.5*sin(a*3.+code)*sin(a*7.+code*1.7)+.35*sin(a*17.+code*2.3);
  float edge=paneAxis.z+(code<${CUT.SAWN}.?(teeth-.5)*clamp(size.x*.045,.05,.35):0.);
  return mod(code,${CUT.SAWN}.)<${CUT.BELOW}.?local.y<edge:local.y>edge;
}
`
export const forestGLSL=`
const float PAINTED=.6;   // the picture is painted brighter than needles are
const vec3 needleMean[${kinds.length}]=vec3[${kinds.length}](${list(kinds,k=>rgb(k.mean))});
const vec3 barkTone[${kinds.length}]=vec3[${kinds.length}](${list(kinds,k=>rgb(k.bark))});
const vec3 woodTone[${kinds.length}]=vec3[${kinds.length}](${list(kinds,k=>rgb(linear(k.wood)))});
${forestCut}
float woodKind(){return mod(floor(seed),8.);}
float woodState(){return floor(seed/8.)-1.;}
bool ofTheForest(){return id==9.&&seed>=8.;}
float woodFinish;   // what this spot of a stem or a bough wears, see finishes.js
// The colour that the bark finishes wear.
void forestWood(){
  woodFinish=finishId;
  if(finishId<.5)return;
  int kind=int(woodKind());
  if(paneAxis.x>.5&&!gl_FrontFacing){
    // Bark is a thin skin in this model. Where it ends at a break, its inner side is wood.
    N=-N;
    if(finishId==${F.CHARCOAL}.)return;
    woodFinish=${F.STRAW}.;
    base=woodTone[kind]*.7;
    return;
  }
  if(finishId==${F.CHARCOAL}.)return;
  float climb=local.y+size.y*.5,own=fract(seed);
  base=barkTone[kind]*(.82+.36*own);
  if(kind==${LOOK.pine.index}){
    // Old pine bark is grey and thick. Further up it peels to thin orange paper.
    float thin=smoothstep(.22,.52,climb/size.y+.13*(noise2(vec2(atan(local.z,local.x)*2.,climb*.8+own*9.))-.5));
    base=mix(base,vec3(.43,.185,.078)*(.8+.4*own),thin);
  }
}
void needleSurface(inout Surface s){
  int kind=int(woodKind());
  float state=woodState(),amount=paneAxis.y,own=fract(seed);
  vec4 leaf=texture(pbrColor,vec3(uv,float(TWIGS)));
  // Twigs lie flat to the eye more often than not. The filter reads those along
  // their short side, so that one counts here.
  vec2 fx=dFdx(uv)*1024.,fy=dFdy(uv)*1024.;
  float px=dot(fx,fx),py=dot(fy,fy),level=max(0.,.5*log2(max(max(min(px,py),max(px,py)/64.),1e-8)));
  // Boughs of a few pixels would sparkle. From there on the outline of the card,
  // which is that of the bough, takes the place of the picture. Only the shapes
  // for far spruces and larches are cut that way.
  float far=smoothstep(105.,140.,dist),solid=kind==0||kind==2?smoothstep(3.0,4.8,level)*far:0.;
  float edge=abs(dot(normalize(cross(dFdx(w),dFdy(w))),V));
  float cover=mix(leaf.a*smoothstep(0.,.22,edge)*(1.+.22*min(level,4.)),1.,solid);
  vec3 photo=mix(leaf.rgb*PAINTED,needleMean[kind],smoothstep(2.6,4.4,level)*far);

  float bough=noise2(local.xz*.83+local.y*.61+own*37.),grain1=noise2(uv*vec2(190.,170.));
  float up=local.y/size.y+.5,glow=0.,burntShare=0.;
  if(state>.5){
    // The fire climbs through the crown: green above, a rim that glows, black below.
    float burnt=burntShare=state>1.5?1.:amount*1.45-up+.34*(bough-.5)+.12*(grain1-.5);
    glow=state>1.5?0.:smoothstep(-.02,.03,burnt)*(1.-smoothstep(.04,.19,burnt));
    cover*=1.-.62*smoothstep(.12,.55,burnt)*(state>1.5?0.:1.)*(1.-solid*.4);
    photo=mix(photo,photo*vec3(.95,.60,.30),smoothstep(-.22,-.02,burnt));
    photo=mix(photo,vec3(.013,.012,.011)*(.6+grain1),smoothstep(.0,.08,burnt));
  }
  if(cover<.45)discard;

  float pit=smoothstep(.008,.09,luma(photo));
  s.ao=mix(mix(.62,1.,pit),.92,solid);
  vec3 c=photo*mix(base/needleMean[kind],vec3(1.),state>.5?smoothstep(0.,.1,burntShare):0.)*(.76+.48*bough)*(.86+.28*own);
  c*=mix(vec3(.94,1.,1.05),vec3(1.12,1.04,.84),smoothstep(.25,.95,bough*.65+own*.45));
  if(!gl_FrontFacing&&level<3.&&state<.5)c=mix(c,luma(c)*vec3(1.,1.14,.86),.30)*1.08;
  s.albedo=min(c,vec3(.42,.38,.24));
  vec2 tilt=texture(turbulence,uv*vec2(7.1,8.7)).ba-.5;
  vec3 facing=normalize(basisAround(normalize(n))*vec3(tilt*mix(1.7,.3,smoothstep(1.,4.,level)),1.));
  s.normal=normalize(facing+V*max(0.,.36-dot(facing,V)));
  float lies=0.;
  if(state<.5&&amount>0.){
    // Snow lies on what looks up, and more of it higher up in the tree.
    lies=smoothstep(.62-.5*amount,.95-.45*amount,facing.y*.75+.30*(bough-.5)+.25*(grain1-.5)*(1.-solid)+.18*up);
    s.albedo=mix(s.albedo,vec3(.72,.77,.83),lies*min(1.,amount*1.6));
    s.ao=mix(s.ao,1.,lies*.6);
  }
  float mixed=smoothstep(.5,4.,level);
  // Needles point every way. A sheen as on one smooth leaf would turn the side of
  // the crown that stands before the sun white.
  s.rough=mix(mix(.80,.46,climate.z),.92,mixed);
  s.f0=mix(.004,.020,climate.z*(1.-mixed));
  if(glow>0.)s.emit=mix(vec3(1.,.15,.012),vec3(1.,.42,.09),glow*glow)*glow*(.15+7.*grain1*grain1*grain1)*(.65+.35*sin(time*9.+bough*31.+own*50.));
  // No light comes through snow or charcoal.
  s.kind=lies>.5||burntShare>.05?${KIND.SOLID}:${KIND.LEAF};
}
`
