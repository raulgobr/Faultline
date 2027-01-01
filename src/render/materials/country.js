import {KIND,frameBlock,mathGLSL,surfaceGLSL} from '../glsl.js'
import {materialUniforms} from './common.js'
import {countryGround} from './country-ground.js'
import {hillFringe} from './dug-hill.js'
import {LINE_SEEN} from '../../game/terrain-trails.js'

// The open country: one square patch of the grid of heights, drawn many times.
// The heights are a texture that both stages read, so the picture stands on the
// very grid that terrain.js and the solver use.
const number=x=>Number.isInteger(x)?x+'.':String(x)
export const gridGLSL=`
uniform highp sampler2D heightMap;   // metres, one texel per point of the grid
uniform vec4 grid;                   // west and north end, metres per cell
float high(vec2 c){return texelFetch(heightMap,ivec2(clamp(c,vec2(0.),vec2(textureSize(heightMap,0)-1))),0).r;}
// Texture place of a point in the world, the same for every map of the grid.
vec2 gridPlace(vec2 p){return ((p-grid.xy)/grid.z+.5)/vec2(textureSize(heightMap,0));}
`
export const countryVertex=frameBlock+gridGLSL+`
uniform mat4 pass;
uniform vec2 fade;                   // metres: a fine patch turns into the coarse one from here to there
uniform vec4 inner;                  // the box of the fine sheet, only for the coarse one behind it
layout(location=0) in vec2 corner;   // place in the patch, in its own cells
layout(location=1) in vec4 tile;     // cell of the north-west corner, cells per step, 1 when it can fade
out vec3 w;
void main(){
  vec2 last=vec2(textureSize(heightMap,0)-1),c=min(tile.xy+corner*tile.z,last),odd=mod(corner,2.)*tile.z;
  float y=high(c);
  w=vec3(grid.x+c.x*grid.z,y,grid.y+c.y*grid.z);
  // Points that the coarser patch does not have sink onto its surface.
  float k=tile.w*smoothstep(fade.x,fade.y,distance(eye.xz,w.xz));
  if(k>0.)w.y=mix(y,.5*(high(c-odd)+high(c+odd)),k);
  if(inner.z>inner.x){
    // The land behind brings a sea of its own, which dives below the real one. It
    // reaches under the fine sheet for a while, so that no gap shows between them.
    vec2 within=min(w.xz-inner.xy,inner.zw-w.xz),shore=abs(w.xz)-2050.;
    if(w.y<-3.6)w.y=-3.6-36.*smoothstep(0.,60.,-max(shore.x,shore.y));
    w.y-=50.*smoothstep(0.,80.,min(within.x,within.y));
  }
  gl_Position=pass*vec4(w,1.);
}
`
// Slope, openness to the sky and curvature of the ground, worked out once.
export const factsFragment=mathGLSL+gridGLSL+`
uniform float finer;                 // texels per point of the grid
out vec4 facts;
float smoothHigh(vec2 c){
  vec2 i=floor(c),f=c-i;
  return mix(mix(high(i),high(i+vec2(1.,0.)),f.x),mix(high(i+vec2(0.,1.)),high(i+vec2(1.)),f.x),f.y);
}
float lump(vec2 p){
  vec2 i=floor(p),f=p-i;
  f=f*f*(3.-2.*f);
  return mix(mix(hash12(i),hash12(i+vec2(1.,0.)),f.x),mix(hash12(i+vec2(0.,1.)),hash12(i+1.),f.x),f.y);
}
// A round surface through a coarse grid, with ribs and gullies on what is high.
float carved(vec2 c){
  vec2 i=floor(c),f=c-i,p=grid.xy+c*grid.z;
  vec4 x=vec4((1.-f.x)*(1.-f.x)*(1.-f.x),4.+f.x*f.x*(3.*f.x-6.),1.+3.*f.x*(1.+f.x*(1.-f.x)),f.x*f.x*f.x)/6.;
  vec4 z=vec4((1.-f.y)*(1.-f.y)*(1.-f.y),4.+f.y*f.y*(3.*f.y-6.),1.+3.*f.y*(1.+f.y*(1.-f.y)),f.y*f.y*f.y)/6.;
  float h=0.,wild=0.,size=30.;
  for(int b=0;b<4;b++)for(int a=0;a<4;a++)h+=x[a]*z[b]*high(i+vec2(a-1,b-1));
  p+=40.*vec2(lump(p/210.),lump(p/210.+9.));
  for(int k=0;k<3;k++,size*=.5)wild+=size*(1.-abs(2.*lump(p/(size*7.)+float(k)*17.)-1.));
  return h+wild*smoothstep(40.,260.,h);
}
void main(){
  vec2 c=gl_FragCoord.xy/finer-.5;
  bool rough=finer>1.5;
  float e=1./finer,n=rough?carved(c-vec2(0.,e)):high(c-vec2(0.,1.)),s=rough?carved(c+vec2(0.,e)):high(c+vec2(0.,1.));
  float a=rough?carved(c-vec2(e,0.)):high(c-vec2(1.,0.)),b=rough?carved(c+vec2(e,0.)):high(c+vec2(1.,0.)),m=rough?carved(c):high(c);
  vec3 up=normalize(vec3(a-b,2.*grid.z*e,n-s));
  // How much of the sky the mountains around this place leave.
  float open=0.;
  for(int i=0;i<12;i++){
    float t=(float(i)+.5)*.5235988,steep=0.,far=1.6;
    vec2 way=vec2(cos(t),sin(t));
    for(int k=0;k<11;k++,far*=1.5)steep=max(steep,(smoothHigh(c+way*far)-m-1.)/(far*grid.z));
    open+=1.-steep/sqrt(1.+steep*steep);
  }
  facts=vec4(up.xz,open/12.,((n+s+a+b)*.25-m)*(rough?.35:1.));
}
`
// How high the shadow of the mountains reaches: whatever is lower lies in it.
export const ridgeFragment=mathGLSL+gridGLSL+`
uniform vec3 towards;                // the way to the sun
out float top;
void main(){
  vec2 c=gl_FragCoord.xy-.5;
  float run=length(towards.xz);
  top=-99.;
  if(run<.01||towards.y<.01)return;
  vec2 way=towards.xz/run;
  float rise=towards.y/run*grid.z;
  for(float d=3.;d<760.;d*=1.055){
    if(rise*d>1100.)break;
    vec2 q=c+way*d,i=floor(q),f=q-i;
    float h=mix(mix(high(i),high(i+vec2(1.,0.)),f.x),mix(high(i+vec2(0.,1.)),high(i+1.),f.x),f.y);
    top=max(top,h-rise*d);
  }
}
`
export const countryFragment=laying=>frameBlock+mathGLSL+surfaceGLSL+gridGLSL+materialUniforms+`
in vec3 w;
uniform sampler2D factMap,paintMap,wayMap,brookMap,burntMap,soakedMap;
uniform sampler2D ridgeMap;          // only for the land behind: metres, see ridgeFragment
uniform float watered;               // whether anybody has fought a fire with water yet
uniform vec4 burnt;                  // west and north end of the squares, one over their metres, embers left
uniform vec4 inner;
vec3 N;
float dist;
`+laying+countryGround+`
void cover(inout Earth e,Earth a,float k){
  e.albedo=mix(e.albedo,a.albedo,k);
  e.bend=mix(e.bend,a.bend,k);
  e.rough=mix(e.rough,a.rough,k);
  e.ao=mix(e.ao,a.ao,k);
}
// Share of a layer whose weight comes from the coarse grid, with a ragged edge.
float ragged(float share,float rough){return smoothstep(.36,.64,share+rough);}
// A path or a stream, half as wide as half_ metres. The side of the nearest line crosses
// zero on its middle, so it is much narrower than the squares of the grid.
float lineOf(vec2 near,float half_,float reach,float rough){
  float off=abs(near.y*2.-1.)*${number(LINE_SEEN)}+rough;
  return (1.-smoothstep(half_-.22,half_+.22+reach,off))*smoothstep(.50,.62,near.x)*min(1.,2.2*half_/max(reach,.01));
}
// The sea of the land behind: it only has to take the colour of the sky.
void distantSea(){
  vec4 swell=texture(turbulence,w.xz*.0031+time*.0013);
  writeSurface(Surface(vec3(.012,.019,.017),.34,0.,.02,normalize(vec3((swell.r-.5)*.05,1.,(swell.g-.5)*.05)),vec3(0.),1.,${KIND.WATER}));
}
void main(){
  ${hillFringe}
  bool coarse=inner.z>inner.x;
  if(coarse){
    vec2 within=min(w.xz-inner.xy,inner.zw-w.xz);
    if(min(within.x,within.y)>90.)discard;
    if(w.y<-3.5){distantSea();return;}
  }
  vec2 at=gridPlace(w.xz);
  dist=distance(eye,w);
  across=spread(w.xz);
  stepX=dFdx(w);
  stepY=dFdy(w);
  vec4 facts=texture(factMap,at),kind=texture(paintMap,at),way=texture(wayMap,at);
  N=normalize(vec3(facts.x,sqrt(max(1.-dot(facts.xy,facts.xy),.01)),facts.y));
  vec4 broad=texture(turbulence,w.xz*.0023),mid=texture(turbulence,mat2(.0173,.0094,-.0094,.0173)*w.xz),
    fine=texture(turbulence,mat2(.118,-.071,.071,.118)*w.xz);
  float loose=(mid.r-.5)*.55+(fine.g-.5)*.35,hollow=clamp(facts.w,-1.5,1.5),height=w.y;
  float steep=1.-N.y;
  // Where a road or a yard is cut into a hill it falls thirty metres within one square.
  // There the face itself counts: the mean of the corners made a tooth of grass in each.
  float face=1.-abs(normalize(cross(stepX,stepY)).y),sheer=smoothstep(.42,.58,face);
  steep=mix(steep,max(steep,face),sheer);
  hollow*=1.-sheer;
  // Rock shows where it is too steep for soil, first on the ribs.
  // Below the tree line turf holds on steeper ground, here more and there less.
  float turf=smoothstep(262.,150.,height+(broad.g-.5)*130.)*smoothstep(.36,.60,broad.r*.45+mid.b*.55);
  float limit=mix(.235,.355,turf),hard=steep+loose*.12-hollow*.035;
  float bare=max(ragged(kind.g,loose)*smoothstep(limit-.10,limit+.02,hard),smoothstep(limit,limit+.095,hard));
  float stones=smoothstep(.10,.17,steep+(broad.a-.5)*.10)*smoothstep(95.,175.,height+(mid.g-.5)*70.);
  stones=max(stones,smoothstep(.07,.13,steep+hollow*.09+(mid.b-.5)*.07)*smoothstep(.02,.30,hollow+(fine.r-.5)*.25)*smoothstep(35.,90.,height));
  float snow=ragged(kind.b,loose*.9+hollow*.22)*max(min(1.,kind.b*4.),smoothstep(150.,210.,height)),cold=smoothstep(238.,300.,height+hollow*46.+(broad.r-.5)*60.+(mid.b-.5)*46.);
  // Here it holds on a steep place, there the wind has swept a level one.
  snow=max(snow,cold)*(1.-smoothstep(.27,.41,steep+(fine.r-.5)*.12+(mid.g-.5)*.30+(broad.b-.5)*.16-hollow*.08));
  // Single rocks come through it.
  float poke=smoothstep(.640,.685,mid.a*.40+fine.b*.50+broad.r*.10+(texture(turbulence,w.xz*.83).b-.5)*.07);
  snow*=1.-poke;
  bare=max(bare,poke*smoothstep(205.,262.,height));
  float trees=smoothstep(.30,.95,kind.r+loose*1.2),crop=ragged(kind.a,(fine.g-.5)*.2),beach=ragged(way.r,loose*.8);
  float reach=max(length(stepX),length(stepY)),path=lineOf(way.gb,.85,reach,(fine.a-.5)*.9);
  vec4 stream=coarse?vec4(0.):texture(brookMap,at);
  float wide=.55+1.5*stream.b,brook=lineOf(stream.rg,wide,reach,(fine.b-.5)*1.3+(mid.g-.5)*1.6)*(1.-.85*snow);
  // Water stays on the floor of its bed: the banks are steeper than it falls.
  brook*=1.-smoothstep(.09,.20,steep-1.+inversesqrt(1.+stream.a*stream.a));
  Earth e=Earth(vec3(.1),vec3(0.),.9,1.);
  float ground=1.-max(max(bare,snow),max(crop,beach));
  if(ground>.004||bare<.996){
    if(trees<.996)e=meadow(broad,mid,fine,height,hollow);
    if(trees>.004)cover(e,woodland(broad,mid,fine),trees);
  }
  if(stones>.004&&bare<.996)cover(e,scree(broad,mid),stones);
  float cleft=0.,ledge=0.,rocky=0.;
  if(bare>.004){
    Earth r=rock(broad,mid,fine,cleft,ledge);
    // Grass and stones hold on ledges and in clefts, the ribs stay bare. In the lower
    // walls moss, grass and dwarf pine follow the beds in long patches.
    vec4 strand=textureLod(turbulence,vec2((w.x-w.z)*.0031,w.y*.019+broad.g*.8),dist*.0006);
    float grown=smoothstep(.50,.62,strand.r*.55+mid.a*.25+fine.g*.20)*smoothstep(250.,120.,height+(broad.b-.5)*120.)*(1.-smoothstep(.50,.74,steep));
    float held=max(max(cleft*.5,ledge*(1.-cold)*smoothstep(.42,.54,mid.a*.55+broad.g*.45)),grown);
    // It ends in tufts and not at a line.
    held*=.62+.76*texture(turbulence,vec2(w.x-w.z,w.y*1.4)*.71).g;
    Earth green=e;
    if(held>.01)cover(green,meadow(broad,mid,fine,height-30.,hollow),smoothstep(0.,.4,held)*(1.-.5*trees));
    e=r;
    rocky=smoothstep(0.,.55,bare*1.55-held*1.5);
    cover(e,green,1.-rocky);
  }
  if(crop>.004)cover(e,field(broad,mid,fine,height,hollow),crop);
  if(beach>.004)cover(e,sand(mid,fine),beach);
  if(path>.004)cover(e,trail(mid,fine),path*(1.-bare*.6));
  if(stream.r>.45)cover(e,banks(mid,fine),lineOf(stream.rg,wide+1.3,reach,(fine.g-.5)*2.4)*(1.-snow)*.85);
  snow=max(smoothstep(0.,.6,snow*1.6-.6*(1.-cleft)*bare),ledge*cold*bare*smoothstep(.40,.54,mid.r*.6+fine.g*.4)*.9);
  if(snow>.004)cover(e,snowfield(broad,mid,fine,path),snow);
  if(brook>.004)cover(e,runningWater(fine,(stream.g*2.-1.)*${number(LINE_SEEN)},stream.a),brook);
  // Blades and leaves stand every way: a slope of them never shines like one smooth face,
  // not against a low sun or the moon and hardly in the rain.
  float leafy=(1.-max(max(beach,path),max(snow,brook)))*(1.-stones)*(1.-rocky);
  float shine=mix(mix(.014,.035,max(beach,max(snow,brook))),.004,leafy);
  Surface s=Surface(e.albedo,e.rough,0.,shine,normalize(N+e.bend),vec3(0.),e.ao*(.25+.75*facts.z),0);
  if(climate.z>0.){
    // Rain: soil and rock turn dark, snow does not.
    float soak=climate.z*(1.-snow);
    s.albedo*=mix(1.,.56,soak);
    s.rough=mix(s.rough,mix(.42,.80,leafy),soak*.8);
    s.f0=mix(s.f0,.035,soak*(1.-leafy));
  }
  // The shading pass knows the shadows on the near ground only, see ridge-shade.js.
  if(coarse&&smoothstep(-2.5,5.,w.y-textureLod(ridgeMap,at,0.).r)<ign(gl_FragCoord.xy,frameIndex))s.kind=${KIND.SHADED};
  vec2 square=((w.xz-burnt.xy)*burnt.z+.5)/vec2(textureSize(burntMap,0));
  float fire=coarse?0.:texture(burntMap,square).r;
  if(fire>.01){
    float eaten=fire+(mid.g-.5)*.34+(fine.r-.5)*.30,black=smoothstep(.28,.46,eaten)*(1.-snow);
    Earth c=cinder(broad,mid,fine);
    s.albedo=mix(s.albedo,c.albedo,black);
    s.normal=normalize(mix(s.normal,normalize(N+c.bend),black*.8));
    s.rough=mix(s.rough,c.rough,black);
    s.f0=mix(s.f0,.008,black);
    // A thin seam eats its way into the grass. Behind it the embers keep together
    // where a trunk or a root has lain.
    vec4 bits=texture(turbulence,w.xz*.73);
    float seam=smoothstep(.25,.32,eaten)*(1.-smoothstep(.34,.43,eaten))*smoothstep(.34,.58,fine.b*.6+bits.g*.4);
    float nest=smoothstep(.645,.735,mid.b*.45+broad.r*.15+fine.r*.4)*smoothstep(.4,.5,eaten);
    float wink=nest*smoothstep(.56,.74,bits.b+.08*sin(time*1.7+fine.b*40.));
    s.emit=vec3(1.,.21,.025)*(seam*(.5+.9*bits.r)+wink*.55)*burnt.w*4.2;
  }
  if(watered>0.&&!coarse){
    // Where flying boats and hoses have been, soil and ash are dark and shine.
    float soaked=texture(soakedMap,square).r;
    soaked*=smoothstep(.08,.5,soaked+(mid.g-.5)*.3)*(1.-snow);
    s.albedo*=mix(1.,.44,soaked);
    s.rough=mix(s.rough,.3,soaked*.8);
    s.emit*=1.-soaked;
  }
  vec3 dx=dFdx(s.normal),dy=dFdy(s.normal);
  float a=s.rough*s.rough;
  s.rough=sqrt(sqrt(min(1.,a*a+min(.5*(dot(dx,dx)+dot(dy,dy)),.18))));
  writeSurface(s);
}
`
