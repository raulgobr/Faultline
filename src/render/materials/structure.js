// Plain paint (0), concrete (1), roofs (16), torn walls and rubble (17),
// brick (28), wood (32) and every id below 40 that nobody else claims.
import {structureCommon} from './structure-common.js'
import {reliefGLSL} from './relief.js'
import {concreteGLSL} from './concrete.js'
import {brokenGLSL} from './broken.js'
import {rubbleGLSL} from './rubble.js'
import {interiorGLSL} from './interior.js'
import {roofGLSL} from './roof.js'
import {roofTilesGLSL} from './roof-tiles.js'

const dispatch=`
// Paint, plastic and varnish: one colour, a little life in the gloss.
void plainSurface(inout Surface s,Piece p){
  vec4 blot=cloud(p,p.m+p.rnd.xy*9.,.19);
  s.albedo=base*(1.+.16*blot.g);
  s.rough=clamp(.52+.35*blot.r,.3,.85);
  pieceWear(s,p,.006,0.,base);
  pieceWeather(s,p,blot.b*2.,.6);
}
// Boards. Grain follows the longest side. A narrow part is a single board.
void woodSurface(inout Surface s,Piece p){
  // A slope of shingles is no plank. Its rows run level however narrow it is,
  // and the halves of one roof share one tone.
  bool roof=p.leaning&&min(size.x,size.y)>2.;
  vec3 along=roof||size.x>=max(size.y,size.z)?vec3(1.,0.,0.):size.y>=size.z?vec3(0.,1.,0.):vec3(0.,0.,1.);
  bool alongT=p.form!=ROUND&&abs(dot(p.t,along))>.7,end=p.form!=ROUND&&abs(dot(p.o,along))>.7;
  // The photograph has upright boards, four to a metre.
  float angle=alongT?PI*.5:0.;
  Piece q=p;
  vec3 over=alongT?p.b:p.t;
  float breadth=dot(abs(over),size);
  if(p.form==BOX&&breadth<.34){
    float at=dot(local,over)/breadth*.2+(floor(p.rnd.x*4.)+.5)*.25;
    if(alongT)q.m.y=at;else q.m.x=at;
  }
  Photo a=photoAt(p,PLANKS,q.m,angle,1.);
  vec4 blot=cloud(p,p.m+p.rnd.xy*9.,.13);
  vec3 grey=vec3(luma(base))*vec3(1.05,1.,.93);
  s.albedo=mix(base,grey,.28+.3*blot.g)*a.tone*(roof?1.:.86+.28*p.rnd.z);
  s.rough=clamp(a.rough,.45,.95);
  if(end)s.albedo*=.72;
  else pieceTilt(s,p,a.tilt);
  pieceWear(s,p,.007,.5,base*1.5);
  pieceWeather(s,p,blot.b*2.,0.);
}
void brickSurface(inout Surface s,Piece p){
  float big=max(size.x,max(size.y,size.z));
  if(p.form==ROCK&&min(size.x,size.z)>2.45){rubbleSurface(s,p);return;}
  vec4 blot=cloud(p,p.m+p.rnd.xy*9.,.23);
  vec3 mortar=vec3(.33,.31,.275);
  if(big<.46){
    // One brick, or half of one, with mortar still on it.
    Photo a=photoAt(p,CONCRETE_ROUGH,p.m,p.rnd.z*6.28,1.6);
    float stuck=smoothstep(.05,.16,blot.b+.5*blot.a+.25*(p.rnd.y-.5));
    s.albedo=mix(base*(.75+.5*p.rnd.x)*mix(vec3(1.),a.tone,.5),mortar*a.tone,stuck*.85);
    s.rough=.93;
    pieceTilt(s,p,a.tilt*.8);
    pieceWear(s,p,.012,1.,base*1.3);
  }else{
    // Ends and beds of a torn piece show snapped bricks and loose mortar.
    float raw=1.-finishedFace(p),z=0.;
    Surface torn_=s;
    if(raw>.5)z=breakSurface(torn_,p,mix(base*1.05,mortar,.22),clamp(.2*pieceThin(),.012,.09));
    else pieceBite(p,.09);
    Photo a=photoOf(p,BRICK);
    s.albedo=base*a.tone*(1.+.4*blot.g);
    s.rough=a.rough;
    s.ao=mix(1.,.8,smoothstep(1.,.5,luma(a.tone)));
    pieceTilt(s,p,a.tilt*1.25);
    if(raw>.5){
      float k=clamp(.5+smoothstep(.1,.3,blot.r)*.5,0.,1.);
      s.albedo=mix(s.albedo,torn_.albedo,k)*mix(1.,.7,z);
      s.normal=normalize(mix(s.normal,torn_.normal,.7));
      s.ao=min(s.ao,torn_.ao);
    }
    pieceWear(s,p,.03,1.,mix(base,mortar,.4));
  }
  float lies=smoothstep(.45,.95,s.normal.y)*clamp(.3+blot.g,0.,.6)*(p.loose?1.:.2)*(1.-.6*climate.z);
  s.albedo=mix(s.albedo,vec3(.34,.3,.25),lies);
  pieceWeather(s,p,clamp(blot.r*2.4,-1.,1.),0.);
}
void concreteSurface(inout Surface s,Piece p){
  if(p.form==BOX&&abs(size.y-SLAB)<.002&&min(size.x,size.z)>2.)storeySurface(s,p);
  else if(p.form==BOX&&abs(size.x-.67)<.002&&abs(size.z-.67)<.002&&size.y>.9)columnSurface(s,p);
  else if(p.form!=ROUND&&(p.leaning&&seed<1024.||p.form!=BOX))brokenSurface(s,p);
  else castSurface(s,p);
}
void wallSurface(inout Surface s,Piece p){
  float thin=pieceThin(),wide=max(size.x,max(size.y,size.z));
  bool heap=p.form==BOX||p.form==ROCK;
  // Impact marks and glass cracks are thin decals with their own colours.
  if(thin<.036&&wide<3.)s.rough=.8;
  else if(p.form==BOX&&size.y>2.2&&thin<.9)plasteredSurface(s,p);
  else if(heap&&min(size.x,size.z)>2.45)rubbleSurface(s,p);
  else brokenSurface(s,p);
}
void structureSurface(inout Surface s){
  Piece p=pieceOf();
  s.normal=p.n;
  if(id==1.)concreteSurface(s,p);
  else if(id==17.)wallSurface(s,p);
  else if(id==16.&&mod(seed,1024.)>.5)tiledSurface(s,p,mod(seed,1024.)>1.5);
  else if(id==16.)roofSurface(s,p);
  else if(id==28.)brickSurface(s,p);
  else if(id==32.)woodSurface(s,p);
  else plainSurface(s,p);
}
`
export const structureGLSL=structureCommon+reliefGLSL+concreteGLSL+brokenGLSL+rubbleGLSL+interiorGLSL+roofGLSL+roofTilesGLSL+dispatch
