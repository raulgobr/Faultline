// Plain paint (0), concrete (1), roofs (16), torn walls and rubble (17),
// brick (28), wood (32) and every id below 40 that nobody else claims.
import {structureCommon} from './structure-common.js'
import {concreteGLSL} from './concrete.js'
import {rubbleGLSL} from './rubble.js'
import {interiorGLSL} from './interior.js'
import {roofGLSL} from './roof.js'

const dispatch=`
void roadSurface(inout Surface s);

// Paint, plastic and varnish: one colour, a little life in the gloss.
void plainSurface(inout Surface s,Piece p){
  vec4 blot=texture(turbulence,p.m*.19+p.rnd.xy)-.5;
  s.albedo=base*(1.+.16*blot.g);
  s.rough=clamp(.52+.35*blot.r,.3,.85);
  pieceEdges(s,p,.006,0.,base);
  pieceWeather(s,p,blot.b*2.,.6);
}
// Boards. Grain follows the longest side. A narrow part is a single board.
void woodSurface(inout Surface s,Piece p){
  vec3 long_=size.x>=max(size.y,size.z)?vec3(1.,0.,0.):size.y>=size.z?vec3(0.,1.,0.):vec3(0.,0.,1.);
  bool alongU=p.form!=ROUND&&abs(dot(p.u,pieceTurn(long_)))>.7,end=p.form!=ROUND&&abs(dot(p.o,long_))>.7;
  vec2 m=alongU?vec2(-p.m.y,p.m.x):p.m;
  float across=p.form==BOX?2.*(alongU?p.edge.y:p.edge.x):9.;
  float breadth=alongU?dot(abs(pieceInto(p.v)),size):dot(abs(pieceInto(p.u)),size);
  if(p.form==BOX&&breadth<.34){
    float side=alongU?-p.side.y:p.side.x;
    m.x=(floor(p.rnd.x*4.)+.5+side*(.5-.5*across/breadth)*.8)*.25;
  }
  Photo a=photoAt(PLANKS,m);
  vec4 blot=texture(turbulence,p.m*.13+p.rnd.xy)-.5;
  vec3 grey=vec3(luma(base))*vec3(1.05,1.,.93);
  s.albedo=mix(base,grey,.28+.3*blot.g)*a.tone*(.86+.28*p.rnd.z);
  s.rough=clamp(a.rough,.45,.95);
  if(end)s.albedo*=.72;
  else pieceTilt(s,p,alongU?vec2(a.tilt.y,-a.tilt.x):a.tilt);
  pieceEdges(s,p,.007,.5,base*1.5);
  pieceWeather(s,p,blot.b*2.,0.);
}
void brickSurface(inout Surface s,Piece p){
  float big=max(size.x,max(size.y,size.z)),thin=min(size.x,min(size.y,size.z));
  if(p.form==ROCK&&min(size.x,size.z)>2.45){rubbleSurface(s,p);return;}
  vec4 blot=texture(turbulence,p.m*.23+p.rnd.xy)-.5;
  vec3 mortar=vec3(.4,.375,.33);
  if(big<.46){
    // One brick, or half of one, with mortar still on it.
    Photo a=photoTurned(CONCRETE_ROUGH,p.m*1.6,p.rnd.z*6.28);
    float stuck=smoothstep(.05,.16,blot.b+.5*blot.a+.25*(p.rnd.y-.5));
    s.albedo=mix(base*(.75+.5*p.rnd.x)*mix(vec3(1.),a.tone,.5),mortar*a.tone,stuck*.85);
    s.rough=.93;
    pieceTilt(s,p,a.tilt*.8);
    pieceEdges(s,p,.012,1.,base*1.3);
  }else{
    Photo a=photoAt(BRICK,p.m);
    s.albedo=base*a.tone*(1.+.4*blot.g);
    s.rough=a.rough;
    s.ao=mix(1.,.8,smoothstep(1.,.5,luma(a.tone)));
    pieceTilt(s,p,a.tilt*1.25);
    // Ends and beds of a torn piece: snapped bricks and crumbling mortar.
    float torn_=1.-finishedFace(p);
    if(torn_>.5||p.form==ROCK){
      Surface raw=s;
      float high=breakSurface(raw,p,mix(base*1.05,mortar,.22));
      float k=clamp(torn_*.62+smoothstep(.1,.3,blot.r)*.5,0.,1.);
      s.albedo=mix(s.albedo,raw.albedo,k);
      s.normal=normalize(mix(s.normal,raw.normal,k));
      s.ao=mix(s.ao,raw.ao,k);
    }
    pieceEdges(s,p,.03,1.,mix(base,mortar,.4));
  }
  float lies=smoothstep(.45,.95,s.normal.y)*clamp(.3+blot.g,0.,.6)*(p.loose?1.:.2)*(1.-.6*climate.z);
  s.albedo=mix(s.albedo,vec3(.4,.35,.29),lies);
  pieceWeather(s,p,clamp(blot.r*2.4,-1.,1.),0.);
}
void concreteSurface(inout Surface s,Piece p){
  if(p.form==BOX&&abs(size.y-SLAB)<.002&&min(size.x,size.z)>2.)storeySurface(s,p);
  else if(p.form==BOX&&abs(size.x-.67)<.002&&abs(size.z-.67)<.002&&size.y>.9)columnSurface(s,p);
  else if(p.form!=ROUND&&(p.leaning&&seed<1024.||p.form!=BOX))brokenSurface(s,p);
  else castSurface(s,p);
}
void wallSurface(inout Surface s,Piece p){
  float thin=min(size.x,min(size.y,size.z)),wide=max(size.x,max(size.y,size.z));
  bool heap=p.form==BOX||p.form==ROCK;
  // Impact marks and glass cracks are thin decals with their own colours.
  if(thin<.036&&wide<3.)s.rough=.8;
  else if(p.form==BOX&&size.y>2.2&&thin<.9)plasteredSurface(s,p);
  else if(heap&&min(size.x,size.z)>2.45)rubbleSurface(s,p);
  else brokenSurface(s,p);
}
void structureSurface(inout Surface s){
  // Pieces of the bridge deck keep their asphalt.
  if(id==17.&&seed==18.){roadSurface(s);return;}
  Piece p=pieceOf();
  s.normal=p.n;
  if(id==1.)concreteSurface(s,p);
  else if(id==17.)wallSurface(s,p);
  else if(id==16.)roofSurface(s,p);
  else if(id==28.)brickSurface(s,p);
  else if(id==32.)woodSurface(s,p);
  else plainSurface(s,p);
}
`
export const structureGLSL=structureCommon+concreteGLSL+rubbleGLSL+interiorGLSL+roofGLSL+dispatch
