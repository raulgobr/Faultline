// Shared by concrete, broken walls, brick, roofs, wood and building
// interiors: which part a fragment belongs to, how photographs are glued to
// it, and what soot, powder and rain did to it afterwards.
import {PBR_LAYERS} from './common.js'

// Width of each photographed layer in metres.
export const TILE_METRES={asphalt:1.85,asphaltPatched:2.5,concrete:2,concreteRough:.8,sidewalk:2,brick:2,limestone:2,
  metalPanel:2,roofing:1.9,grass:2,soil:2,rubble:2,bark:2.2,woodPlanks:1,rust:2.2,plasterInterior:2}

const number=x=>Number.isInteger(x)?x+'.':String(x)
const tiles=`const float pieceTile[16]=float[16](${PBR_LAYERS.map(name=>number(TILE_METRES[name])).join(',')});`

export const structureCommon=tiles+`
// What the outline of a part tells about its history.
const int BOX=0,SLAB_FACE=1,SLAB_RIM=2,ROCK=3,ROUND=4;
struct Piece{
  int form;     // one of the shapes above
  vec3 o;       // outward normal in the part's own axes
  vec3 n,u,v;   // world normal and the two texture directions
  vec2 m;       // metres along u and v
  vec2 edge;    // metres to the nearest edge of a box along u and v
  vec2 side;    // on which side that edge lies, -1 or 1
  vec3 rnd;     // random numbers that travel with the part
  float px;     // metres covered by one pixel of this surface
  bool loose;   // moves or leans: textures follow the part, not the world
  bool leaning; // no longer upright
};
vec3 pieceTurn(vec3 p){return p+2.*cross(spin.xyz,cross(spin.xyz,p)+spin.w*p);}
vec3 pieceInto(vec3 p){return p-2.*cross(spin.xyz,spin.w*p-cross(spin.xyz,p));}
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
// A resting part is known by its place. A moving one keeps only its size and
// colour, which still tells neighbouring fragments apart.
vec3 pieceRandom(){
  vec3 key=mover>.5||device>.5?size*7.31+tint.rgb*vec3(91.,57.,33.):floor((w-pieceTurn(local))*2.+.237)+size*3.17;
  return vec3(hash22(key.xz+key.y*1.618),hash12(key.zy*1.31+key.x*.77));
}
Piece pieceOf(){
  Piece p;
  p.form=pieceForm();
  p.o=normalize(face/max(size,vec3(1e-4)));
  p.leaning=abs(spin.x)+abs(spin.z)>.003;
  p.loose=mover>.5||device>.5||id==17.||seed>=1024.||abs(spin.w)<.99999;
  p.rnd=pieceRandom();
  // Lay the texture into the plane of each facet. Nothing stretches, and
  // the image top points up wherever the part has an up.
  vec3 t=abs(p.o.y)>.97?normalize(vec3(abs(p.o.y),-p.o.x*sign(p.o.y),0.)):normalize(vec3(p.o.z,0.,-p.o.x));
  vec3 b=cross(p.o,t);
  vec3 at=p.loose?local:w;
  p.m=p.form==ROUND&&abs(p.o.y)<.9?vec2(atan(local.x,local.z)*.25*(size.x+size.z),at.y):vec2(dot(at,t),dot(at,b));
  vec2 dx=dFdx(p.m),dy=dFdy(p.m);
  p.px=p.form==ROUND?dist*2.*tanY*screen.w:max(length(dx),length(dy));
  if(p.loose)p.m+=(p.rnd.xy-.5)*37.;
  vec3 reach=size*.5-abs(local);
  p.edge=p.form==BOX?vec2(dot(abs(t),reach),dot(abs(b),reach)):vec2(9.);
  p.side=vec2(dot(local,t)<0.?-1.:1.,dot(local,b)<0.?-1.:1.);
  p.n=pieceTurn(p.o);p.u=pieceTurn(t);p.v=pieceTurn(b);
  return p;
}
void pieceTilt(inout Surface s,Piece p,vec2 tilt){s.normal=normalize(s.normal+p.u*tilt.x+p.v*tilt.y);}

// A photograph as variation around its own average: colour ratio, tangent
// normal and roughness.
struct Photo{vec3 tone;vec2 tilt;float rough;};
Photo photoAt(int layer,vec2 m){
  vec3 st=vec3(vec2(m.x,-m.y)/pieceTile[layer],float(layer)),d=texture(pbrDetail,st).rgb;
  return Photo(min(texture(pbrColor,st).rgb/max(pbrMean[layer].rgb,.01),2.6),d.rg*2.-1.,d.b);
}
Photo photoTurned(int layer,vec2 m,float angle){
  float c=cos(angle),k=sin(angle);
  Photo a=photoAt(layer,vec2(c*m.x+k*m.y,c*m.y-k*m.x));
  a.tilt=vec2(c*a.tilt.x-k*a.tilt.y,k*a.tilt.x+c*a.tilt.y);
  return a;
}
Photo photoMix(Photo a,Photo b,float k){return Photo(mix(a.tone,b.tone,k),mix(a.tilt,b.tilt,k),mix(a.rough,b.rough,k));}
// Two turned samples in slow patches hide the repeat on wide surfaces.
Photo photoWide(int layer,vec2 m){
  float k=smoothstep(.4,.6,texture(turbulence,m*.029).r);
  return photoMix(photoAt(layer,m),photoTurned(layer,m*.87+13.,2.2),k);
}
// Share of the pixel covered by the band from a to b.
float bandAA(float x,float a,float b,float px){return clamp((min(x+px*.5,b)-max(x-px*.5,a))/px,0.,1.);}

// Authored colours were chosen for the old display curve. This moves them
// into the narrow range of real cement and stone and keeps their order.
vec3 mineralTone(vec3 c){
  float l=max(luma(c),.004);
  return mix(c,l*vec3(1.05,1.,.91),.3)*(.6*pow(l,.55)/l);
}
// Worn corners catch the light, and now and then a chip is missing.
void pieceEdges(inout Surface s,Piece p,float radius,float chips,vec3 fresh){
  if(p.form!=BOX)return;
  float worn=smoothstep(.56,.74,texture(turbulence,p.m*.83+p.rnd.yz).b)*chips;
  float r=radius*(1.+3.5*worn);
  vec2 k=clamp(1.-p.edge/r,0.,1.);
  k*=min(1.,r/p.px);
  pieceTilt(s,p,p.side*k*(.75+.5*worn));
  s.albedo=mix(s.albedo,fresh,worn*smoothstep(.1,.5,max(k.x,k.y))*.8);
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
  s.albedo*=mix(vec3(1.),vec3(.2,.17,.15),clamp(marks.x*(.9+.6*grain),0.,1.));
  float dust=clamp(marks.y*(.75+.7*grain),0.,.9);
  s.albedo=mix(s.albedo,vec3(.47,.42,.35),dust);
  s.normal=normalize(mix(s.normal,p.n,dust*.5));
  s.rough=mix(s.rough,.97,dust);
  float wet=climate.z*(1.-shelter)*smoothstep(-.35,.7,p.n.y+.25*grain)*(1.-.6*dust);
  s.albedo*=mix(1.,.55,wet);
  s.rough=mix(s.rough,.38+.12*grain,wet*.75);
}
`
