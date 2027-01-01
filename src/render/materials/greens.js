import {KIND} from '../glsl.js'
import {BLADES,FAR_IRON,FAR_PLANT,PLANT_REACH,POTTED,ROOT,SHARE} from '../../game/greens.js'

// Real plants close by: the blades of the lawns and the leaves of hedges,
// shrubs, flowers and litter. They are GRASS parts with a param of 3 or more,
// see src/game/greens.js for what uv holds.

// How a lawn looks at a place, shared by the ground and by its blades. In the
// result a is how thirsty the grass is. \`bare\` is the share of open soil.
export const turfTone=`
vec4 turfTone(vec2 p,vec4 broad,vec4 mid){
  float thirst=smoothstep(.42,.72,broad.r*.55+mid.g*.45);
  return vec4(mix(vec3(.046,.092,.018),vec3(.098,.112,.036),thirst*.70)*(1.+.5*(broad.g-.5)+.4*(mid.r-.5)),thirst);
}
float turfBare(vec4 broad,vec4 mid,float fine){
  return smoothstep(.665,.76,broad.b*.5+mid.b*.4+fine*.1);
}
const mat2 BROAD=mat2(.031,.012,-.012,.031),MID=mat2(.17,-.09,.09,.17);
`

// Vertex stage. The tint of a blade is no colour but the free part of its tile:
// x from r to g and z from b to a, as shares of the tile.
export const greenSway=`
uniform sampler2D turbulence;
uniform float mover;
${turfTone}
float windAt(vec3 p){
  return .6+.4*sin(time*.53-dot(p.xz,vec2(.031,.022)))*sin(time*.19+1.3)+hour.y*(1.1+.8*sin(time*1.7+p.x*.3));
}
#define PLANTS (quality>1.5?${PLANT_REACH[2]}.:quality>.5?${PLANT_REACH[1]}.:${PLANT_REACH[0]}.)
void swayGreen(){
  float gust=windAt(w);
  if(seed<${BLADES}.5){
    // Every corner asks at the root, so that a blade stands or sinks as a whole.
    vec2 root=w.xz-n.xz/n.y*${ROOT};
    float dice=fract(uv.x),high=uv.y,d=length(vec3(root.x,center.y,root.y)-eye)/(quality>1.5?1.:quality>.5?.7:.45);
    vec2 at=(root-center.xz)/dimensions.xz+.5;
    vec4 broad=textureLod(turbulence,BROAD*root,0.),mid=textureLod(turbulence,MID*root,0.);
    // Fewer blades stay with the distance. The rest sinks into the ground.
    float share=mix(1.,${SHARE[1]},smoothstep(1.9,3.5,d));
    share=mix(share,${SHARE[2]},smoothstep(7.,11.,d))*(1.-smoothstep(15.,23.,d));
    share*=1.-.93*turfBare(broad,mid,.5);
    if(uv.x>1.)share*=smoothstep(.54,.62,broad.a*.6+mid.r*.4);
    float stands=smoothstep(-.02,.05,share-dice);
    // A tile that ends in the middle of a lawn keeps the blades beyond its rim.
    vec4 edge=vec4(at.x-tint.r,tint.g-at.x,at.y-tint.b,tint.a-at.y)*dimensions.xxzz+step(vec4(-.002,.998,-.002,.998),vec4(-tint.r,tint.g,-tint.b,tint.a));
    float rim=min(min(edge.x,edge.y),min(edge.z,edge.w));
    stands*=step(0.,rim);
    // Tufts of taller grass, and what the mower leaves along walls and kerbs
    float tall=.70+.85*smoothstep(.3,.72,mid.a)*(.6+.8*broad.a);
    tall*=1.+.95*(1.-smoothstep(.03,.17,rim))*smoothstep(.35,.6,mid.r);
    // Beyond the rim there may be a road, a kerb lower than the lawn.
    w.y+=dimensions.y*(position.y+.5)*(tall-1.)-(1.-stands)*(rim<0.?.5:.13);
    w.xz+=vec2(.90,.43)*high*high*(.004+.007*sin(time*2.3+dot(root,vec2(3.1,2.3))+dice*4.))*gust;
    n=normalize(vec3(0.,1.6,0.)+vec3(fract(dice*37.)-.5,0.,fract(dice*91.)-.5)*.7);
  }else if(seed!=${FAR_IRON}.||length(center.xyz-eye)<PLANTS&&mover<.5&&pass==viewProj){
    // Near the eye the rich model of a plant is there as well, see meadow.js.
    // Shadows and what has come loose keep the plain one.
    bool close=length(center.xyz-eye)<PLANTS,far=seed>${FAR_PLANT}.-.5;
    if(seed<${POTTED}.&&mover<.5&&far==close&&(!far||pass==viewProj)){w=center.xyz;return;}
    float high=max(0.,position.y+.5)*dimensions.y;
    float a=sin(time*1.9+dot(w,vec3(1.7,.9,1.3))),b=sin(time*6.1+dot(w,vec3(9.7,8.1,7.9)));
    w.xz+=(vec2(.90,.43)*(.012*a+.006)*high+vec2(-.43,.90)*.0022*b*uv.y)*gust;
    w.y+=.0018*b*uv.y*gust;
  }
}
`

export const greensGLSL=turfTone+`
// See terrain.js.
Grain still(int layer,vec2 p,float metres,vec4 d);
const vec3 SPROUTS[16]=vec3[16](
  vec3(.052,.092,.021),vec3(.040,.082,.022),vec3(.022,.052,.016),vec3(.088,.140,.030),
  vec3(.060,.090,.026),vec3(.085,.062,.043),vec3(1.),vec3(.52,.30,.03),
  vec3(.215,.175,.075),vec3(.050,.036,.025),vec3(.105,.062,.036),vec3(.125,.150,.105),
  vec3(.62,.61,.56),vec3(.30,.13,.03),vec3(.120,.130,.045),vec3(.140,.175,.055));
void bladeSurface(inout Surface s){
  if(excavated(w.xz)>.03)discard;
  int kind=int(uv.x);
  float dice=fract(uv.x),high=uv.y,shade=fract(dice*57.31),turn=fract(dice*23.7);
  vec4 broad=texture(turbulence,BROAD*w.xz),mid=texture(turbulence,MID*w.xz);
  vec4 tone=turfTone(w.xz,broad,mid);
  // From afar a lawn of blades has to look like the lawn that is painted.
  float near=1.-smoothstep(5.,16.,dist);
  vec3 c=tone.rgb*mix(vec3(1.),mix(vec3(.62,.72,.55),vec3(1.62,1.55,1.12),shade),mix(.45,1.,near));
  c=mix(c,vec3(.235,.200,.092),step(mix(.975,.89,tone.a),turn)*.75*near);
  s.albedo=(kind>0?SPROUTS[kind]*(.9+.4*shade):c)*mix(mix(.62,.42,near),mix(.98,1.42,near),smoothstep(0.,.9,high));
  s.ao=mix(.34,1.,smoothstep(0.,.62,high));
  s.rough=mix(.62,.86,1.-near);
  s.f0=mix(.036,.012,1.-near);
  s.normal=normalize(N.y<0.?-N:N);
  s.kind=${KIND.LEAF};
  if(climate.z>0.){
    s.albedo*=1.-.3*climate.z;
    s.rough=mix(s.rough,.42,climate.z*.8);
  }
}
void greenSurface(inout Surface s){
  if(seed<${BLADES}.5){bladeSurface(s);return;}
  if(seed<${FAR_IRON}.&&mover<.5&&excavated(w.xz)>.1)discard;
  int kind=int(uv.x);
  float dice=fract(uv.x),open=clamp(uv.y,0.,1.);
  vec3 c=kind==6?base*(.78+.44*dice):SPROUTS[kind]*(.62+.76*dice);
  if(kind==13)c=mix(mix(vec3(.30,.16,.035),vec3(.20,.075,.028),smoothstep(.3,.55,dice)),vec3(.33,.25,.06),smoothstep(.7,.8,dice));
  // Young leaves at the outside are paler and yellower than those within.
  bool leafy=kind<=3||kind==11||kind==14||kind==15;
  if(leafy)c*=mix(vec3(.78,.86,.90),vec3(1.24,1.16,.92),smoothstep(.35,1.,open)*(.4+.6*dice));
  s.albedo=c*mix(.55,1.08,open);
  s.ao=mix(.16,1.,open);
  s.rough=kind==9||kind==10?.95:kind==5?.85:kind==6||kind==12?.66:.62+.2*dice;
  s.f0=kind==9||kind==10?.02:.036;
  s.normal=normalize(N+V*max(0.,.3-dot(N,V)));
  s.rough=mix(s.rough,.9,smoothstep(6.,20.,dist));
  // The body of a hedge from afar: all the leaves that the model leaves out.
  if(kind==0){
    float v=texture(turbulence,vec2(w.x+w.z*.8,w.y+w.z*.35)*1.7).g;
    s.albedo=SPROUTS[1]*mix(.30,1.65,smoothstep(.40,.68,v))*(N.y>.5?1.35:1.);
    s.ao=mix(.35,1.,smoothstep(.36,.6,v));
  }
  // The dark body behind the leaves: more leaves, too deep to be made out.
  if(kind==2&&open<.2){
    float v=texture(turbulence,vec2(w.x+w.z*.8,w.y+w.z*.35)*3.1).g;
    s.albedo*=mix(.35,3.4,smoothstep(.42,.72,v));
  }
  if(kind==9){
    vec4 d=spread(w.xz);
    Grain earth=still(SOIL,w.xz,.55,d);
    s.albedo=vec3(.082,.058,.040)*earth.tone*mix(.6,1.2,open);
    s.normal=normalize(N+EAST*earth.slope.x+SOUTH*earth.slope.y);
  }
  s.kind=kind==5||kind==9||kind==10?${KIND.SOLID}:${KIND.LEAF};
  if(climate.z>0.){
    s.albedo*=1.-.25*climate.z;
    s.rough=mix(s.rough,.34,climate.z*.7);
  }
}
`
