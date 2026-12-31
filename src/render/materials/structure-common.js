// Shared by concrete, broken walls, brick, roofs, wood and building
// interiors: which part a fragment belongs to, how photographs are glued to
// it, and what soot, powder and rain did to it afterwards.
import {PBR_LAYERS} from './common.js'

// Width of each photographed layer in metres, as in public/art/pbr/manifest.json.
export const TILE_METRES={asphalt:1.85,asphaltPatched:1.85,concrete:3,concreteRough:.8,sidewalk:2.4,brick:2,limestone:2,
  metalPanel:2,roofing:1.9,grass:1.4,soil:1.3,rubble:2,bark:2.15,woodPlanks:1,rust:2.2,plasterInterior:2}

const number=x=>Number.isInteger(x)?x+'.':String(x)
const tiles=`const float pieceTile[16]=float[16](${PBR_LAYERS.map(name=>number(TILE_METRES[name])).join(',')});`

// Normals of the two solids that stand in for lumps. Both are mirror
// symmetric, so one octant and its three nearest neighbours are enough.
const lumps=`
const vec3 lumpSides[16]=vec3[16](
  vec3(.525731,0.,.850651),vec3(.850651,.525731,0.),vec3(0.,.850651,.525731),
  vec3(-.525731,0.,.850651),vec3(.850651,-.525731,0.),vec3(0.,.850651,-.525731),
  vec3(.57735),vec3(0.,.934172,.356822),vec3(.356822,0.,.934172),vec3(.934172,.356822,0.),
  vec3(-.57735,.57735,.57735),vec3(.57735,-.57735,.57735),vec3(.57735,.57735,-.57735),
  vec3(0.,.934172,-.356822),vec3(-.356822,0.,.934172),vec3(.934172,-.356822,0.));
`
export const structureCommon=tiles+lumps+`
// What the outline of a part tells about its history.
const int BOX=0,SLAB_FACE=1,SLAB_RIM=2,ROCK=3,ROUND=4;
struct Piece{
  int form;     // one of the shapes above
  vec3 o,t,b;   // outward normal and texture directions in the part's own axes
  vec3 n,u,v;   // the same three in the world
  vec2 m;       // metres along t and b
  vec2 dx,dy;   // how m changes from pixel to pixel
  float px;     // metres covered by one pixel of this surface
  float rim;    // metres to the nearest edge of this face
  vec2 rimDir;  // towards that edge, along t and b
  float bend;   // tangent of half the angle by which the next face turns
  float hidden; // above 0 when the face beyond that edge looks away from us
  vec3 rnd;     // random numbers that travel with the part
  bool loose;   // moves or leans: textures follow the part, not the world
  bool leaning; // no longer upright
};
vec3 pieceTurn(vec3 p){return p+2.*cross(spin.xyz,cross(spin.xyz,p)+spin.w*p);}
vec3 pieceInto(vec3 p){return p+2.*cross(spin.xyz,cross(spin.xyz,p)-spin.w*p);}
// Boxes have exact axis normals. The broken slabs of crush.js are nearly flat
// on both faces and nearly upright at the rim. Lumps are neither.
int pieceForm(){
  float y=abs(face.y);
  if(max(max(abs(face.x),abs(face.z)),y)>.99999)return BOX;
  vec3 bend=fwidth(face);
  if(bend.x+bend.y+bend.z>4e-6)return ROUND;
  if(y>.97)return SLAB_FACE;
  return y>1e-5&&y<.2?SLAB_RIM:ROCK;
}
// Random numbers that belong to a part. In a standing building it is known by
// its place. Debris is known by its footprint and colour instead, so nothing
// changes when a piece comes to rest or when the heap below it grows.
vec3 pieceRandom(bool debris){
  vec3 key=debris?vec3(size.x*7.31,dot(tint.rgb,vec3(91.,57.,33.)),size.z*5.17):
    floor((w-pieceTurn(local))*2.+.237)+size*3.17;
  return vec3(hash22(key.xz+key.y*1.618),hash12(key.zy*1.31+key.x*.77));
}
// Slope per metre of a value that is linear on this face.
vec2 pieceSlope(Piece p,float x,float y){
  float det=p.dx.x*p.dy.y-p.dx.y*p.dy.x;
  return vec2(p.dy.y*x-p.dx.y*y,p.dx.x*y-p.dy.x*x)/(abs(det)<1e-14?1e-14:det);
}
bool lumpOfTwelve(){vec3 f=abs(face);float top=max(f.x,max(f.y,f.z));return top>.8&&top<.9;}
// Finds the nearest edge, and whether the face behind it can be seen.
void pieceEdge(inout Piece p){
  vec3 eyeAt=local+pieceInto(V)*dist;
  p.rim=9.;p.rimDir=vec2(0.);p.bend=0.;p.hidden=0.;
  if(p.form==BOX){
    vec3 reach=size*.5-abs(local);
    vec2 e=vec2(dot(abs(p.t),reach),dot(abs(p.b),reach));
    vec3 to=e.x<e.y?p.t:p.b;
    float side=dot(local,to)<0.?-1.:1.;
    p.rim=min(e.x,e.y);p.bend=1.;
    p.rimDir=e.x<e.y?vec2(side,0.):vec2(0.,side);
    p.hidden=(.5*dot(abs(to),size)-side*dot(to,eyeAt))/dist;
  }else if(p.form==SLAB_FACE||p.form==SLAB_RIM){
    bool top=p.form==SLAB_FACE;
    float up=uv.y>.5?-1.:1.,f=top?uv.x:uv.y>.5?1.-uv.y:uv.y;
    vec2 g=top?pieceSlope(p,dFdx(uv.x),dFdy(uv.x)):up*pieceSlope(p,dFdx(uv.y),dFdy(uv.y));
    float steep=max(length(g),1e-4);
    p.rim=f/steep;p.rimDir=-g/steep;p.bend=.9;
    vec3 to=top?p.t*p.rimDir.x+p.b*p.rimDir.y:vec3(0.,-up,0.);
    p.hidden=(p.rim-dot(to,eyeAt-local))/dist;
  }else if(p.form==ROCK){
    bool twelve=lumpOfTwelve();
    float r=twelve?.45295:.4609,near=-9.;
    vec3 x=local/size,q=vec3(0.),mirror=vec3(x.x<0.?-1.:1.,x.y<0.?-1.:1.,x.z<0.?-1.:1.);
    for(int i=twelve?0:6;i<(twelve?6:16);i++){
      vec3 c=lumpSides[i]*mirror;
      float d=dot(c,x);
      if(d>near&&dot(c,face)<.999){near=d;q=c;}
    }
    q/=size;
    vec3 g=q-p.o*dot(p.o,q);
    float steep=max(length(g),1e-5),c=dot(p.o,normalize(q));
    p.rim=max(r-near,0.)/steep;
    p.rimDir=vec2(dot(g,p.t),dot(g,p.b))/steep;
    p.bend=sqrt(max(1.-c,0.)/max(1.+c,.2));
    p.hidden=(r-dot(q,eyeAt))/(length(q)*dist);
  }
}
Piece pieceOf(){
  Piece p;
  p.form=pieceForm();
  p.o=normalize(face/max(size,vec3(1e-4)));
  p.leaning=abs(spin.x)+abs(spin.z)>.003;
  p.loose=mover>.5||device>.5||id==17.||seed>=1024.||abs(spin.w)<.99999;
  p.rnd=pieceRandom(p.leaning||p.form!=BOX||mover>.5||device>.5||id==17.||seed>=1024.);
  // Lay the texture into the plane of each facet. Nothing stretches, and
  // the image top points up wherever the part has an up.
  p.t=abs(p.o.y)>.97?normalize(vec3(abs(p.o.y),-p.o.x*sign(p.o.y),0.)):normalize(vec3(p.o.z,0.,-p.o.x));
  p.b=cross(p.o,p.t);
  vec3 at=p.loose?local:w;
  p.m=p.form==ROUND&&abs(p.o.y)<.9?vec2(atan(local.x,local.z)*.25*(size.x+size.z),at.y):vec2(dot(at,p.t),dot(at,p.b));
  p.px=dist*2.*tanY*screen.w;
  p.dx=dFdx(p.m);p.dy=dFdy(p.m);
  // The wrap of a round part has no usable difference between its two ends.
  if(p.form==ROUND&&length(p.dx)+length(p.dy)>p.px*24.){p.dx=vec2(p.px,0.);p.dy=vec2(0.,p.px);}
  if(p.form!=ROUND)p.px=max(length(p.dx),length(p.dy));
  pieceEdge(p);
  if(p.loose)p.m+=(p.rnd.xy-.5)*37.;
  p.n=pieceTurn(p.o);p.u=pieceTurn(p.t);p.v=pieceTurn(p.b);
  return p;
}
void pieceTilt(inout Surface s,Piece p,vec2 tilt){s.normal=normalize(s.normal+p.u*tilt.x+p.v*tilt.y);}
// Four slow noises from -.5 to .5 with m metres and the given frequency.
// Filtered like any texture, so they end in their average far away.
vec4 cloud(Piece p,vec2 m,float often){return textureGrad(turbulence,m*often,p.dx*often,p.dy*often)-.5;}

// A photograph as variation around its own average: colour ratio, tangent
// normal and roughness. It may be turned, and scaled by a factor.
struct Photo{vec3 tone;vec2 tilt;float rough;};
Photo photoAt(Piece p,int layer,vec2 m,float angle,float scale){
  float k=scale/pieceTile[layer];
  vec2 a=vec2(cos(angle),sin(angle));
  mat2 toImage=k*mat2(a.x,a.y,a.y,-a.x);
  vec3 st=vec3(toImage*m,float(layer));
  vec2 gx=toImage*p.dx,gy=toImage*p.dy;
  vec3 d=textureGrad(pbrDetail,st,gx,gy).rgb;
  vec2 tilt=d.rg*2.-1.;
  return Photo(min(textureGrad(pbrColor,st,gx,gy).rgb/max(pbrMean[layer].rgb,.01),2.6),
    vec2(a.x*tilt.x-a.y*tilt.y,a.y*tilt.x+a.x*tilt.y),d.b);
}
Photo photoOf(Piece p,int layer){return photoAt(p,layer,p.m,0.,1.);}
Photo photoMix(Photo a,Photo b,float k){return Photo(mix(a.tone,b.tone,k),mix(a.tilt,b.tilt,k),mix(a.rough,b.rough,k));}
// Two turned samples in slow patches hide the repeat on wide surfaces.
Photo photoWide(Piece p,int layer){
  return photoMix(photoOf(p,layer),photoAt(p,layer,p.m+13.,2.2,.87),smoothstep(-.1,.1,cloud(p,p.m,.029).r));
}
// Share of the pixel covered by the band from a to b.
float bandAA(float x,float a,float b,float px){return clamp((min(x+px*.5,b)-max(x-px*.5,a))/px,0.,1.);}

// Authored colours were chosen for the old display curve. This moves them
// into the narrow range of real cement and stone and keeps their order.
vec3 mineralTone(vec3 c){
  float l=max(luma(c),.004);
  return mix(c,l*vec3(1.05,1.,.91),.3)*(.54*pow(l,.55)/l);
}
// Worn corners catch the light, and now and then a chip is missing.
void pieceWear(inout Surface s,Piece p,float radius,float chips,vec3 fresh){
  float worn=smoothstep(.04,.22,cloud(p,p.m+p.rnd.yz*9.,.83).b)*chips;
  float r=radius*(1.+3.*worn),k=clamp(1.-p.rim/r,0.,1.);
  k*=k*min(1.,r/p.px);
  pieceTilt(s,p,p.rimDir*p.bend*k);
  s.albedo=mix(s.albedo,fresh,worn*smoothstep(.06,.4,k)*.8);
}
float pieceThin(){return min(size.x,min(size.y,size.z));}
// Bites pieces out of a flat face where its edge is the outline.
void pieceBite(Piece p,float reach){
  vec4 a=cloud(p,p.m,.61);
  float deep=reach*clamp(.35+1.5*a.g+.8*a.a,0.,1.)*clamp(p.hidden*6.,0.,1.);
  if(p.rim<deep)discard;
}

// Marks of the event, kept by history-map.js: soot on the ground, powder at
// street level and in sixteen layers of eight metres above it.
vec2 pieceHistory(vec2 st){return vec2(st.x,(st.y+(w.z< -349.?1.:0.))*.5);}
vec2 piecePowder(vec2 st,float layer){
  return textureLod(historyMap,pieceHistory((vec2(mod(layer,4.),floor(layer*.25))+clamp(st,.004,.996))*.25),0.).ba;
}
vec2 pieceMarks(vec3 n){
  vec2 st=(w.xz+vec2(0.,w.z< -349.?600.:0.))/512.+.5;
  if(device>.5||max(abs(st.x-.5),abs(st.y-.5))>.48)return vec2(0.);
  vec4 ground=textureLod(historyMap,pieceHistory(st),0.);
  float soot=ground.r*exp(-max(w.y-.5,0.)*.17);
  if(w.y<3.1&&n.y>.45)return vec2(soot,ground.g*n.y);
  float l=clamp((w.y-2.)*.125,0.,15.);
  vec2 high=st+n.xz*.002,field=mix(piecePowder(high,floor(l)),piecePowder(high,ceil(l)),fract(l));
  float angle=(field.y-.5)*2.*PI,facing=clamp(-dot(n.xz,vec2(cos(angle),sin(angle))),0.,1.);
  return vec2(soot,field.x*clamp(.19+n.y*.84+facing*.68,0.,1.));
}
// grain: any detail from -1 to 1, so borders follow the surface.
// shelter: 1 where rain never falls.
void pieceWeather(inout Surface s,Piece p,float grain,float shelter){
  vec2 marks=pieceMarks(p.n);
  float soot=clamp(marks.x*(.9+.6*grain),0.,1.);
  vec3 burnt=vec3(.2,.17,.15);
  // Slabs that lie in the street burn as black as the tarmac around them.
  if(w.y<.5&&p.n.y>.5){
    soot=max(soot,smoothstep(.1,.55,marks.x*(1.2+.45*grain)));
    burnt=vec3(.085,.08,.077);
  }
  s.albedo*=mix(vec3(1.),burnt,soot);
  // Nothing under soot shines, neither old oil nor paint.
  s.rough=mix(s.rough,.95,soot*.85);
  s.f0*=1.-.5*soot;
  float powder=clamp(marks.y*(.75+.7*grain),0.,.9);
  s.albedo=mix(s.albedo,vec3(.4,.365,.31),powder);
  s.normal=normalize(mix(s.normal,p.n,powder*.5));
  s.rough=mix(s.rough,.97,powder);
  float wet=climate.z*(1.-shelter)*smoothstep(-.35,.7,p.n.y+.25*grain)*(1.-.6*powder);
  s.albedo*=mix(1.,.55,wet);
  s.rough=mix(s.rough,.38+.12*grain,wet*.75);
}
`
