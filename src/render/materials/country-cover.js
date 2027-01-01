import {KIND} from '../glsl.js'
import {CARPET,CARPETS,COVER,FAR_SHARE,FIELD,K,KEEPS,REACH,RINGS,THING,THINGS,TILE,TREAD} from '../../game/country-cover-kinds.js'

// What grows on the ground of the open country, see src/game/country-cover-kinds.js
// for what uv, param, rotation and tint of such a part hold.
const vec=a=>`vec3(${a.map(x=>Number.isInteger(x)?x+'.':x).join(',')})`
const num=x=>Number.isInteger(x)?x+'.':String(x)
const keeps=CARPETS.map(({name,shape})=>num(KEEPS[shape??name]??FAR_SHARE))

// Vertex stage. Needs turbulence and windAt() of greens.js.
export const coverSway=`
uniform sampler2D treadMap;   // the way things lie, how flat, how scorched
uniform vec4 downwash;        // x, z, radius and strength of the wind under a rotor
const float COVER_KEEPS[${keeps.length}]=float[${keeps.length}](${keeps.join(',')});
const vec2 COVER_WIND=vec2(.90,.43);
// Fronts of wind run over the country. x is how hard one presses here.
vec2 coverGust(vec2 p){
  float front=textureLod(turbulence,p*.0107-COVER_WIND*time*.036,0.).r*.62+textureLod(turbulence,p*.029-COVER_WIND*time*.078,0.).g*.38;
  return vec2(smoothstep(.36,.70,front),windAt(vec3(p.x,0.,p.y)));
}
vec2 coverLean(vec2 p,vec2 gust,float dice){
  vec2 lean=COVER_WIND*(.03+.34*gust.x)*gust.y;
  lean+=vec2(-.43,.90)*.045*sin(time*3.3+dice*40.+p.x*.7)*(.4+gust.x)*gust.y;
  vec2 off=p-downwash.xy;
  float r=length(off),wash=downwash.w*smoothstep(downwash.z,downwash.z*.25,r);
  // The air runs outwards in rings. Right below the hub it stands still.
  return lean*(1.-wash)+off/max(r,.5)*wash*(1.25+.45*sin(time*11.-r*1.5+dice*3.))*smoothstep(0.,3.,r);
}
void layCover(){
  float kind=floor(seed*.25+.01),quarter=seed-4.*kind,dice=fract(uv.x);
  int what=int(uv.x);
  vec2 q=position.xz*dimensions.xz,m=normal.xz;
  if(quarter>2.5){q=vec2(-q.y,q.x);m=vec2(-m.y,m.x);}
  else if(quarter>1.5){q=-q;m=-m;}
  else if(quarter>.5){q=vec2(q.y,-q.x);m=vec2(m.y,-m.x);}
  // The ground below: the two triangles of the tile lie as those of terrain.js.
  vec2 at=q/dimensions.xz+.5,p=center.xz+q;
  bool east=at.x>at.y;
  vec2 rise=east?vec2(rotation.y-rotation.x,rotation.w-rotation.y):vec2(rotation.w-rotation.z,rotation.z-rotation.x);
  float ground=center.y+rotation.x+dot(at,rise);
  vec4 broad=textureLod(turbulence,p*.0083,0.),fine=textureLod(turbulence,p*.053,0.);
  bool guest=what>=${K.STEM}&&what<=${K.WISP},litter=what>=${K.MOSS}&&what<=${K.STONE},crop=kind>${CARPET.wheat-1}.5&&kind<${CARPET.cabbage}.5||kind==${CARPET.stubble}.;
  // Flowers of one kind keep together, and grass stands thick here and thin there.
  // Only slow noise will do: all corners of a plant have to come to one answer.
  float drift=what==${K.BLUE}?broad.b:what==${K.ROSE}?1.-broad.g:what==${K.YELLOW}?1.-broad.b:broad.g;
  // Blueberries and stones lie in drifts, with bare ground between them.
  float patchy=smoothstep(.34,.62,fine.r*.66+broad.b*.34);
  float share=what==${K.STONE}?.22+1.1*patchy:litter?1.:guest?tint.g*(crop?1.:.35+1.1*smoothstep(.38,.64,drift)):tint.r*(crop?1.:kind==${CARPET.wood}.?.20+1.15*patchy:.62+.62*smoothstep(.25,.65,broad.b*.5+fine.r*.5));
  // On a slope steeper than this loose stones do not come to rest.
  if(what==${K.STONE})share*=1.-smoothstep(.72,1.1,length(rise/dimensions.xz));
  vec3 ends=quality>1.5?${vec(RINGS[2])}:quality>.5?${vec(RINGS[1])}:${vec(RINGS[0])};
  float d=length(vec3(p.x,center.y,p.y)-eye),few=COVER_KEEPS[int(kind)];
  float keep=dimensions.x<${num(TILE*1.5)}?mix(1.,few,smoothstep(ends.x*.5,ends.x*.95,d)):
    dimensions.x<${num(TILE*3)}?few*mix(1.,.25,smoothstep(ends.y*.6,ends.y*.96,d)):
    dimensions.x<${num(TILE*6)}?few*mix(1.,crop?.3:0.,smoothstep(ends.z*.55,ends.z*.96,d)):
    few*(1.-smoothstep(ends.z*${num(FIELD*.55)},ends.z*${num(FIELD*.92)},d));
  float stands=smoothstep(-.02,guest?.09:.04,min(share,1.)*keep-dice);
  // Of what has burnt a black stump is left, and later fresh green comes up.
  vec4 trod=textureLod(treadMap,p*${num(1/(TREAD.size*TREAD.step))},0.);
  // The map repeats itself. Beyond its edge nothing is known.
  trod.ba*=step(max(abs(p.x-eye.x),abs(p.y-eye.z)),${num(TREAD.size*TREAD.step/2-5)});
  float burn=max(clamp(tint.a,0.,1.),trod.a),fresh=clamp(tint.a-1.,0.,1.),lot=fract(dice*17.31+uv.x*.13);
  float black=step(lot,burn*1.02-.01),again=black*step(fract(dice*53.7),fresh*.9-.05);
  float high=(position.y+.5)*dimensions.y,h=max(high,0.);
  float tall=crop?.93+.16*fine.r:litter?1.:.62+.80*smoothstep(.22,.70,broad.g*.45+fine.r*.55);
  if(what==${K.MOSS}){h*=.55;m*=.6;}
  h*=tall*(litter?1.:mix(1.,mix(.13+.25*fract(dice*31.7),.34*fresh,again),black));
  if(kind==${CARPET.stubble}.&&!guest)h=what==${K.EAR}?0.:min(h,.10+.07*fract(dice*7.7));
  // Bitten off, but for the tufts that no animal likes.
  if(kind==${CARPET.pasture}.&&!litter)h*=guest?.4:.15+.13*fract(dice*7.7)+.4*smoothstep(.64,.76,fine.g);
  vec2 gust=coverGust(p),bend=vec2(0.);
  if(!litter){
    bend=coverLean(p,gust,dice)*h*min(1.,h*1.25);
    if(kind==${CARPET.reed}.||kind==${CARPET.maize}.||kind==${CARPET.sunflower}.)bend*=.36;
    h-=dot(bend,bend)/(2.*h+.1);
    // A charred stub is too short and too stiff to lie down.
    float laid=trod.b*(1.-.85*black);
    bend+=(trod.rg*2.-1.)*h*laid*.9;
    h*=1.-.90*laid;
  }
  w=vec3(p.x+bend.x,ground+min(high,0.)+h*stands-(1.-stands)*.07,p.y+bend.y);
  n=normalize(vec3(m.x,normal.y,m.y)-vec3(rise.x/dimensions.x,0.,rise.y/dimensions.z)*.9);
  local=vec3(gust.x*gust.y*(1.-trod.b),h,black+again);
  face=vec3(0.,1.,0.);
}
// Single things: they stand as their rotation says and shrink away with the distance.
void standThing(){
  float wide=max(max(dimensions.x,dimensions.y),dimensions.z),most=quality>1.5?${num(REACH.most[2])}:quality>.5?${num(REACH.most[1])}:${num(REACH.most[0])};
  float far=clamp(wide*${num(REACH.per)},${num(REACH.least)},most),d=length(center.xyz-eye);
  vec3 off=w-center.xyz;
  if(seed<${THINGS.STIFF-.5}){
    float h=max(0.,(position.y+.5)*dimensions.y),dice=fract(center.x*.37+center.z*.71+uv.x);
    vec2 gust=coverGust(center.xz);
    off.xz+=coverLean(center.xz,gust,dice)*h*min(1.,h)*.45;
  }else if(seed<${THINGS.FLOAT+.5}&&seed>${THINGS.FLOAT-.5})off.y+=.012*sin(time*1.1+w.x*1.7+w.z);
  w=center.xyz+off*smoothstep(far,far*.86,d);
}
`

const LOOK={
  [K.BLADE]:[.072,.118,.026],[K.DRY]:[.245,.195,.088],[K.SEED]:[.215,.155,.085],[K.LEAF]:[.040,.088,.020],[K.DEEP]:[.016,.038,.011],[K.YOUNG]:[.092,.150,.034],
  [K.STEM]:[.060,.098,.026],[K.HEART]:[.56,.33,.03],[K.WHITE]:[.74,.75,.69],[K.YELLOW]:[.74,.47,.015],[K.BLUE]:[.155,.135,.56],[K.ROSE]:[.45,.10,.29],[K.WISP]:[.082,.120,.034],
  [K.MOSS]:[.036,.058,.011],[K.LITTER]:[.125,.066,.032],[K.TWIG]:[.085,.063,.047],[K.STONE]:[.188,.179,.163],[K.HEATHER]:[.20,.070,.150],[K.EAR]:[.44,.30,.105],
  [K.FERN]:[.050,.108,.023],[K.MAIZE]:[.047,.090,.019],[K.COB]:[.115,.062,.022],[K.SUN]:[.74,.385,.010],[K.CABBAGE]:[.125,.195,.125],[K.REED]:[.115,.145,.045],[K.PLUME]:[.215,.170,.070],
  [K.BARK]:[.080,.045,.024],[K.CUT]:[.44,.33,.20],[K.CAP]:[.50,.03,.012],[K.HAY]:[.42,.30,.12],[K.LILY]:[.042,.100,.028],[K.ROCK]:[.170,.165,.155]
}
const looks=Array.from({length:32},(_,i)=>vec(LOOK[i]))
// What grew where a crater is now. Near the rim, where little is gone, it stays.
export const coverCut=`if(id==${COVER}.&&seed<${THINGS.FLOAT+.5}&&excavated(w.xz)>.3)discard;`
export const coverGLSL=`
const vec3 COVER_LOOK[32]=vec3[32](${looks.join(',')});
// The disc of a sunflower is full of seeds, green in the middle and golden where the
// last florets still bloom. Petals have streaks, and are darker from behind.
void sunflower(inout Surface s,int what,float open,float turn){
  vec4 soft=texture(turbulence,(w.xz+w.y*.6)*1.9),fine=texture(turbulence,(w.xz-w.y*.4)*11.);
  if(what==${K.COB}){
    float ring=clamp((open-.55)*2.5,0.,1.);
    vec3 side=normalize(vec3(N.z,1e-4,-N.x)),over=cross(N,side);
    vec2 cell=vec2(dot(w,side),dot(w,over))*150.;
    cell.x+=.5*mod(floor(cell.y),2.);
    float grain=1.-smoothstep(.12,.55,length(fract(cell)-.5));
    vec3 c=mix(vec3(.115,.105,.022),vec3(.050,.022,.010),smoothstep(.18,.42,ring));
    c=mix(c,vec3(.330,.150,.016),smoothstep(.70,.95,ring+.12*(fine.g-.5)));
    s.albedo=c*mix(1.,.45+1.1*grain,1.-smoothstep(2.,7.,dist));
    s.normal=normalize(s.normal+(side*(fract(cell.x)-.5)+over*(fract(cell.y)-.5))*.8*(1.-smoothstep(1.5,5.,dist)));
    s.rough=.85;
  }else if(what==${K.SUN}){
    s.albedo*=(.66+.34*soft.r+.40*fine.g)*mix(vec3(1.),vec3(1.05,.80,.6),smoothstep(.45,.8,soft.g)*.7);
    if(!gl_FrontFacing)s.albedo*=vec3(.80,.66,.5);
  }else if(what==${K.LEAF}){
    s.albedo*=.60+.50*soft.r+.42*fine.g;
    s.albedo=mix(s.albedo,vec3(.17,.14,.035),smoothstep(.66,1.0,soft.g+(.45-open)*.5+(turn-.5)*.2)*.6);
  }
}
void coverSurface(inout Surface s){
  int what=int(uv.x);
  bool tile=seed<${THING}.;
  float dice=fract(uv.x),open=clamp(uv.y,0.,1.),shade=fract(dice*57.31),turn=fract(dice*23.7),fate=tile?local.z:tint.a>1.5?1.:0.;
  bool dead=what>=${K.LITTER}&&what<=${K.STONE}||what==${K.COB}||what==${K.BARK}||what==${K.CUT}||what==${K.HAY}||what==${K.ROCK};
  bool petal=what>=${K.HEART}&&what<=${K.ROSE}||what==${K.SUN}||what==${K.CAP};
  float near=1.-smoothstep(12.,55.,dist);
  vec3 c=COVER_LOOK[what];
  if(tile&&(what==${K.BLADE}||what==${K.WISP})){
    // The same light and dark places as the ground below, see country.js.
    vec4 broad=texture(turbulence,w.xz*.0021),mid=texture(turbulence,w.xz*.017);
    c*=(.72+.56*broad.r)*(.8+.4*mid.g);
    c=mix(c,COVER_LOOK[${K.DRY}],step(turn,tint.b*(.5+mid.b))*.8);
    c=mix(c,c*vec3(1.55,1.22,.8),step(.80,shade)*.6);
  }
  if(what==${K.CAP}&&dice>.5)c=vec3(.17,.075,.026);
  if(what==${K.LITTER})c=mix(c,vec3(.20,.105,.035),step(.7,turn));
  // Grains sit in rows on an ear. Their gaps are all that one sees of them.
  if(what==${K.EAR})c*=mix(1.,.58+.62*smoothstep(.15,.6,abs(fract(w.y*68.+(N.x-N.z)*.9)-.5)*2.),1.-smoothstep(4.,13.,dist));
  if(what==${K.EAR}||what==${K.DRY})c*=mix(vec3(1.),vec3(.86,1.02,.80),turn*.8);
  c*=mix(1.,.74+.56*shade,mix(.35,1.,near));
  if(!tile)c*=base;
  // Grass that a gust lays over shows its paler side.
  if(tile&&!dead)c*=1.+.42*clamp(local.x,0.,1.4)*open*(1.-.5*near*step(local.y,.4));
  s.albedo=c*(petal?.9+.2*open:mix(.42,1.28,open));
  s.ao=petal?1.:mix(.26,1.,smoothstep(0.,.62,open));
  s.rough=dead?.93:petal?.72:what==${K.CABBAGE}||what==${K.MAIZE}||what==${K.LILY}?.48:.60+.2*shade;
  s.f0=dead?.025:mix(.012,.034,near);
  s.normal=what==${K.STONE}||what==${K.ROCK}?N:normalize(N.y<0.?-N:N);
  s.kind=dead?${KIND.SOLID}:${KIND.LEAF};
  if(what==${K.STONE}||what==${K.MOSS}){
    vec2 q=w.xz+w.y*.7;
    vec4 speck=texture(turbulence,q*(what==${K.MOSS}?5.3:2.3)),fine=texture(turbulence,q*(what==${K.MOSS}?31.:14.));
    if(what==${K.MOSS}){
      // Velvet: the tips at the rim of a cushion catch the light.
      float rim=1.-abs(dot(s.normal,V));
      s.albedo*=(.5+.9*speck.b)*(.55+.9*fine.g)*(1.+1.1*rim*rim);
      s.albedo=mix(s.albedo,s.albedo*vec3(2.3,1.55,1.1),smoothstep(.50,.72,speck.g));
      s.normal=normalize(s.normal+vec3(speck.r+fine.r-1.,0.,speck.g+fine.b-1.)*1.2*near);
    }else{
      // Broken stone has faces. Each piece has a tone of its own.
      vec3 side=normalize(cross(dFdx(w),dFdy(w)));
      s.normal=normalize(mix(N,dot(side,N)<0.?-side:side,.6)+vec3(speck.r-.5,0.,speck.g-.5)*.4*near);
      s.albedo*=(.55+.5*speck.b+.4*fine.g)*(.72+.56*shade);
      s.albedo=mix(s.albedo,s.albedo*vec3(1.22,1.,.78),step(.66,turn)*.7);
    }
  }
  if(what==${K.MAIZE}||what==${K.REED}){
    // Fine veins run along a leaf, which is the way its face tilts. Old leaves
    // at the foot dry from their tips.
    float tilt=length(N.xz);
    vec2 across=vec2(-N.z,N.x)/max(tilt,.05);
    vec4 soft=texture(turbulence,(w.xz+w.y*.6)*1.3),fine=texture(turbulence,(w.xz-w.y*.4)*9.);
    float vein=smoothstep(.25,.9,abs(fract(dot(w.xz,across)*88.)-.5)*2.);
    s.albedo*=(.66+.5*soft.r+.34*fine.g)*mix(1.,.80+.42*vein,smoothstep(.12,.32,tilt)*(1.-smoothstep(1.3,3.6,dist)));
    s.albedo=mix(s.albedo,vec3(.215,.165,.066)*(.6+.8*fine.b),smoothstep(.60,.80,soft.g+(.52-open)*.42+(turn-.5)*.22)*.85);
    s.rough=.52+.22*fine.r;
  }
  if(tile&&floor(seed*.25+.01)==${CARPET.sunflower}.)sunflower(s,what,open,turn);
  // What has burnt is soot with ash on it.
  if(fate>.5&&fate<1.5){
    s.albedo=mix(vec3(.014,.0125,.0115),vec3(.15,.145,.14),step(.86,turn)*.5)*(.6+.8*shade);
    s.rough=.95;s.f0=.015;s.kind=${KIND.SOLID};
  }else if(fate>1.5)s.albedo=COVER_LOOK[${K.YOUNG}]*(.7+.6*shade)*mix(.6,1.2,open);
  if(climate.z>0.){
    s.albedo*=1.-.28*climate.z;
    s.rough=mix(s.rough,.40,climate.z*.75);
  }
}
`
