// Shared by everything that lies on the ground: photographs without visible
// repeats, standing water, the cut-out above craters, and the soot and powder
// that past collapses left behind. Needs materialCommon.
import {PAGES} from '../../game/crater-map.js'
import {ACROSS,CELLS,DOWN} from '../../game/history-map.js'
// Needs the sampler excavationMap.
export const excavatedGLSL=`
// Crater field, see crater-map.js. Red and green mark the two triangles of a
// square metre that were dug up, blue holds the depth of the damage at its
// corners. Where nothing was dug one look at the table is enough.
float excavated(vec2 p){
  vec2 a=p+vec2(${PAGES.left*16}.,${PAGES.top*16}.);
  if(min(a.x,a.y)<0.||max(a.x,a.y)>=${PAGES.squares*16}.)return 0.;
  ivec2 i=ivec2(a);
  ivec2 at=i>>4;
  vec2 entry=texelFetch(excavationMap,ivec2(at.x+(at.y/${PAGES.table})*${PAGES.squares},at.y%${PAGES.table}),0).rg;
  int page=int(entry.x*255.+entry.y*65280.+.5)-1;
  if(page<0)return 0.;
  i=(i&15)+ivec2(page%${PAGES.across},page/${PAGES.across})*${PAGES.page}+ivec2(0,${PAGES.table});
  vec2 f=fract(a);
  vec3 o=texelFetch(excavationMap,i,0).rgb;
  float s=f.x+f.y;
  if((s>1.?o.g:o.r)<.5)return 0.;
  float x=texelFetch(excavationMap,i+ivec2(1,0),0).b,z=texelFetch(excavationMap,i+ivec2(0,1),0).b;
  return max(.002,s<=1.?o.b*(1.-s)+x*f.x+z*f.y:
    texelFetch(excavationMap,i+ivec2(1),0).b*(s-1.)+x*(1.-f.y)+z*(1.-f.x));
}
`
export const layingGLSL=`
const vec3 EAST=vec3(1.,0.,0.),SOUTH=vec3(0.,0.,1.);
vec3 hash32(vec2 p){
  vec3 q=fract(vec3(p.xyx)*vec3(.1031,.103,.0973));
  q+=dot(q,q.yxz+33.33);
  return fract((q.xxy+q.yzz)*q.zyx);
}
vec4 hash42(vec2 p){
  vec4 q=fract(vec4(p.xyxy)*vec4(.1031,.103,.0973,.1099));
  q+=dot(q,q.wzxy+33.33);
  return fract((q.xxyz+q.yzzw)*q.zywx);
}
// Exact share of a pixel that a stripe covers. Thin lines fade with distance
// and never flicker. px is the size of the pixel across the stripe in metres.
float stripe(float x,float halfWidth,float px){
  px=max(px,2e-4);
  return clamp((min(x+.5*px,halfWidth)-max(x-.5*px,-halfWidth))/px,0.,1.);
}
// Coverage of a shape from its signed distance, negative inside.
float inside(float sd,float px){return clamp(.5-sd/max(px,2e-4),0.,1.);}
// Screen derivatives of a ground position. Take them before any branch.
vec4 spread(vec2 p){return vec4(dFdx(p),dFdy(p));}

// A photograph relative to its own average colour. slope tilts a normal along
// the two axes of p.
struct Grain{vec3 tone;vec2 slope;float rough;};
// Three copies of the photograph, turned and shifted at random per corner of a
// triangle lattice, blend over narrow borders. No repeat survives, not even
// from the roofs. cells is the number of lattice steps per tile.
Grain grain(int layer,vec2 p,float metres,float cells,vec4 d){
  vec2 st=p/metres;
  d/=metres;
  float slice=float(layer);
  Grain g=Grain(vec3(0.),vec2(0.),0.);
  vec3 even=1./max(pbrMean[layer].rgb,vec3(.01));
  if(quality<.5){
    vec4 t=textureGrad(pbrDetail,vec3(st,slice),d.xy,d.zw);
    return Grain(textureGrad(pbrColor,vec3(st,slice),d.xy,d.zw).rgb*even,(t.rg*2.-1.)*vec2(1.,-1.),t.b);
  }
  vec2 k=st*cells;
  k=vec2(k.x-.57735027*k.y,1.15470054*k.y);
  vec2 corner=floor(k),f=k-corner;
  float third=1.-f.x-f.y,up=step(third,0.),flip=2.*up-1.;
  vec3 share=max(vec3(-third*flip,up-f.y*flip,up-f.x*flip),0.);
  share*=share;share*=share*share;
  share/=share.x+share.y+share.z;
  for(int i=0;i<3;i++){
    if(share[i]<.02)continue;
    vec3 h=hash32(corner+(i==0?vec2(up):i==1?vec2(up,1.-up):vec2(1.-up,up))+slice*7.);
    float a=h.z*6.2831853;
    mat2 turned=mat2(cos(a),sin(a),-sin(a),cos(a));
    vec3 at=vec3(turned*st+h.xy,slice);
    vec2 gx=turned*d.xy,gy=turned*d.zw;
    vec4 t=textureGrad(pbrDetail,at,gx,gy);
    g.tone+=share[i]*textureGrad(pbrColor,at,gx,gy).rgb;
    g.slope+=share[i]*(((t.rg*2.-1.)*vec2(1.,-1.))*turned);
    g.rough+=share[i]*t.b;
  }
  g.tone*=even;
  return g;
}

// Water on a surface that faces the sky. depth is its level above the lowest
// ground nearby in centimetres, soak how wet the pores are, porous how much
// a soaked surface darkens. Lighting then finds the reflections by itself.
float pooled=0.;
// Streets that a broken hydrant wets, see effects-utilities.js. Two rows each:
// x, z, radius, strength of the spot, then where the water runs along the kerb.
uniform vec4 soaked[16];
float drenched(vec2 p){
  float wet=0.;
  if(soaked[0].w<=0.)return wet;
  for(int i=0;i<8;i++){
    vec4 spot=soaked[2*i],run=soaked[2*i+1];
    if(spot.w<=0.)break;
    vec2 q=p-spot.xy;
    float reach=spot.z*(1.+.22*sin(atan(q.y,q.x)*3.+spot.x)+.13*sin(atan(q.y,q.x)*7.+spot.y));
    wet=max(wet,spot.w*(1.-smoothstep(reach*.55,reach,length(q))));
    float l=length(run.zw);
    if(l<.1)continue;
    q=p-run.xy;
    float along=clamp(dot(q,run.zw)/l,0.,l),wide=.55+.5*sin(along*.9+spot.x)*sin(along*.37)+.5*(1.-along/l);
    wet=max(wet,spot.w*(1.-smoothstep(wide*.6,wide+.35,length(q-run.zw/l*along)))*(1.-smoothstep(l-3.,l,along)));
  }
  return wet;
}
void flood(inout Surface s,float depth,float soak,float porous,float film){
  float pool=smoothstep(0.,.2,depth);
  soak=max(soak,pool);
  pooled=pool;
  vec3 deep=s.albedo*mix(vec3(1.),s.albedo/max(max(s.albedo.r,max(s.albedo.g,s.albedo.b)),.01),.5);
  s.albedo=mix(s.albedo,deep*porous,soak);
  s.rough=mix(s.rough,mix(min(film,s.rough),.045,pool),soak);
  s.f0=mix(s.f0,.02,pool);
  s.ao=mix(s.ao,1.,pool);
  vec4 air=texture(turbulence,w.xz*.23+time*vec2(.011,.017))+texture(turbulence,w.zx*.37-time*vec2(.013,.009));
  vec3 calm=normalize(vec3((air.b-1.)*.011,1.,(air.a-1.)*.011));
  s.normal=normalize(mix(mix(s.normal,N,soak*.42),calm,pool));
}

${excavatedGLSL}// Asphalt and flagstones break into irregular slabs. A slab is whole or gone,
// so the rim of a crater is a line of broken corners instead of a curve.
const float BROKEN_SLAB=.58;
vec2 slabCentre(vec2 cell){return (cell+.1+.8*hash22(cell+19.))*BROKEN_SLAB;}
bool slabGone(vec2 centre){return excavated(centre)>.06+.3*hash12(floor(centre*9.)+3.);}
vec2 nearestSlab(vec2 p){
  vec2 cell=floor(p/BROKEN_SLAB),best=p;
  float least=1e9;
  for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){
    vec2 c=slabCentre(cell+vec2(i,j));
    float d=dot(c-p,c-p);
    if(d<least){least=d;best=c;}
  }
  return best;
}
// Distance to the closest joint between two slabs. With onlyStanding the
// joint counts only where the neighbour is still in place.
float slabJoint(vec2 p,vec2 centre,bool onlyStanding,out vec2 away){
  vec2 cell=floor(p/BROKEN_SLAB);
  float least=1e9;
  away=vec2(0.);
  for(int j=-2;j<=2;j++)for(int i=-2;i<=2;i++){
    vec2 c=slabCentre(cell+vec2(i,j)),gap=centre-c;
    float span=dot(gap,gap);
    if(span<1e-5)continue;
    float d=dot(p-.5*(centre+c),gap)/sqrt(span);
    if(d<least&&(!onlyStanding||!slabGone(c))){least=d;away=gap/sqrt(span);}
  }
  return least;
}
// Whether a place belongs to a pavement rather than to the carriageway.
bool pavedAt(vec2 p){
  vec2 a=abs(mod(p+28.,56.)-28.);
  return min(a.x,a.y)>7.1;
}
// Call before anything else for parts of the fixed city.
bool dugOut(){
  if(excavation<.5||w.y>1.34)return false;
  float m=excavated(w.xz);
  if(m<=0.)return false;
  if(w.y<-.01||m>.42)return true;
  return m>.085&&slabGone(nearestSlab(w.xz));
}
`
// Needs a world position called w and the uniform historyMap.
export const powderGLSL=`
// Soot in red and settled powder in green, one metre per texel. Blue and
// alpha hold sixteen slices of what the walls above caught, with its wind.
// Every square of the world that has been marked has a bank of its own, see
// history-map.js. x and y are the place in it from 0 to 1, z is its number. Where
// nothing ever fell x and y are 9.
vec3 pastAt(vec2 p){
  vec2 square=floor(p/${CELLS.size}.+.5),at=square+vec2(${CELLS.left}.,${CELLS.top}.);
  if(min(at.x,at.y)<0.||at.x>=${CELLS.wide}.||at.y>=${CELLS.deep}.)return vec3(9.,9.,0.);
  float n=floor(texelFetch(historyMap,ivec2(int(at.x)+int(at.y)*${CELLS.wide},${DOWN*512}),0).r*255.+.5)-1.;
  return n<0.?vec3(9.,9.,0.):vec3((p-square*${CELLS.size}.)/512.+.5,n);
}
vec2 pastTexel(vec3 at){return (vec2(mod(at.z,${ACROSS}.),floor(at.z/${ACROSS}.))+at.xy)*512./vec2(${ACROSS*512}.,${DOWN*512+1}.);}
vec2 powderSlice(vec3 at,float layer){
  vec2 slice=vec2(mod(layer,4.),floor(layer*.25));
  return textureLod(historyMap,pastTexel(vec3((slice+clamp(at.xy,.004,.996))*.25,at.z)),0.).ba;
}
float powderOn(vec3 up){
  vec3 at=pastAt(w.xz);
  if(max(abs(at.x-.5),abs(at.y-.5))>.48)return 0.;
  if(w.y<3.1&&up.y>.45)return textureLod(historyMap,pastTexel(at),0.).g*up.y;
  float l=clamp((w.y-2.)*.125,0.,15.);
  vec3 high=at+vec3(up.xz*.002,0.);
  vec2 field=mix(powderSlice(high,floor(l)),powderSlice(high,ceil(l)),fract(l));
  if(field.x<.006)return 0.;
  float a=(field.y-.5)*6.2831853;
  return field.x*clamp(.19+up.y*.84+.68*clamp(-dot(up.xz,vec2(cos(a),sin(a))),0.,1.),0.,1.);
}
`
const weatherGLSL=`
// Runs after every material. Soot blackens, powder covers in a matt coat that
// gathers in hollows, tyres clear their paths and water turns it to mud.
// Facades and concrete read the same maps by their own rules, unless the
// concrete is a kerb or a bridge deck.
float cleared=0.;
bool streetPart=false;
// The ground around a reactor that has gone up. Whatever it was, it is coal now, under
// patches of grey ash. Nothing else burns the map above 213 of 255, see history-map.js.
void turnToCoal(inout Surface s,vec3 up){
  vec3 at=pastAt(w.xz);
  if(max(abs(at.x-.5),abs(at.y-.5))>.49)return;
  float burn=smoothstep(.845,.97,textureLod(historyMap,pastTexel(at),0.).r);
  if(burn<=0.)return;
  // In the pit itself the bare soil still shows.
  burn*=mix(.5,1.,smoothstep(-4.,-.1,w.y));
  vec4 wide=texture(turbulence,w.xz*.013),fine=texture(turbulence,w.xz*.17);
  float ash=smoothstep(.5,.74,wide.g*.62+fine.r*.38)*(.5+.5*fine.b);
  s.albedo=mix(s.albedo,mix(vec3(.0105,.01,.0098),vec3(.088,.081,.074),ash)*(.7+.6*fine.g),burn*.97);
  s.rough=mix(s.rough,.95,burn);
  s.f0*=1.-.5*burn;
  s.normal=normalize(mix(s.normal,up,burn*.3));
}
void weather(inout Surface s){
  // Powder is too fine to be seen from afar. The black ground around a reactor is not.
  bool far=dist>420.;
  if(device>.5||id==4.||id==5.||id==7.||id==9.||id==37.||id==47.||far&&(w.y>.5||dist>1500.))return;
  vec3 up=normalize(n);
  if(w.y<1.6&&w.y>-12.&&(up.y>.4||w.y<.5)&&mover<.5)turnToCoal(s,up);
  if(!streetPart&&(id<=1.||id>=10.&&id<=17.||id==28.||id==32.||id==48.))return;
  vec3 at=pastAt(w.xz);
  vec4 fleck=texture(turbulence,plane*.21),drift=texture(turbulence,plane*.047);
  if(w.y<.5&&up.y>.5&&max(abs(at.x-.5),abs(at.y-.5))<.49){
    float burn=textureLod(historyMap,pastTexel(at),0.).r;
    if(burn>.01){
      float soot=smoothstep(.12,.62,burn*1.25+.5*(fleck.r-.5)*burn+.42*(drift.g-.5)*burn);
      // White lines burn off, or they would shine on the black street.
      if(id==18.)s.albedo*=1.-.92*soot;
      s.albedo=mix(s.albedo,vec3(.017,.0155,.0145)+s.albedo*.1,soot*.93);
      s.rough=mix(s.rough,.93,soot*.7*(1.-pooled));
      s.f0*=1.-.4*soot;
    }
  }
  if(far)return;
  // Counted from the cut-off, so the layer thins out to nothing at its edge.
  float dust=powderOn(up)-.012;
  if(dust<=0.)return;
  float hollow=clamp(1.35-s.ao,0.,1.);
  // Grains also land on grains, so the covered share is 1 - exp(-amount).
  float cover=1.-exp(-4.6*dust*max(.15,1.+1.5*(fleck.g-.5)+1.3*(drift.r-.5)+1.2*hollow));
  cover*=(mover>.5?.72:.96)*(1.-.62*cleared)*(1.-.9*pooled);
  float mud=climate.z*step(.5,up.y);
  vec3 powder=mix(vec3(.43,.405,.365),vec3(.255,.185,.115),silt)*(.86+.28*fleck.b)*mix(1.,.45,mud);
  s.albedo=mix(s.albedo,powder,cover);
  s.rough=mix(s.rough,mix(.97,.5,mud),cover);
  s.f0=mix(s.f0,.035,cover*(1.-s.metal));
  if(cover>.5)s.metal=0.;
  s.normal=normalize(mix(s.normal,up,cover*.55));
}
`
export const groundGLSL=layingGLSL+powderGLSL+weatherGLSL
