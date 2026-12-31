import {BAYS,LEVELS} from '../../game/blaze-fire.js'
import {PLACE,PLACES,REACH,ROW} from '../../game/blaze-soot.js'

// A facade on fire. The map says how hot and how black each bay is, see
// blaze-soot.js. Panes burst, the room behind them burns, and soot creeps up
// the wall from the head of every window, also past the floor above. What has
// burnt out stays a black hole in a black wall.
export const facadeFireGLSL=`
uniform sampler2D blazeMap; // heat and soot of every bay
uniform float blazing;      // buildings that have burnt
uniform vec4 blazeBox[${PLACES}]; // their middle and half their size
uniform vec4 blazeLot[${PLACES}]; // lot, bays along x and z, height of the ground floor

ivec2 blazeCorner(float lot){return ivec2(mod(lot,${ROW}.)*${BAYS}.,floor(lot/${ROW}.)*${LEVELS}.);}
// Two buildings can share an address. Only one of them has burnt.
bool blazeHere(ivec2 corner){
  corner.y+=${PLACE};
  vec4 place=floor(vec4(texelFetch(blazeMap,corner,0).rg,texelFetch(blazeMap,corner+ivec2(1,0),0).rg)*255.+.5);
  vec2 home=vec2(place.x*256.+place.y,place.z*256.+place.w)/16.-${REACH}.;
  return distance(home,w.xz)<120.;
}
vec2 burnOf(ivec2 corner,vec2 cell,float level){
  return level<0.?vec2(0.):texelFetch(blazeMap,corner+ivec2(cell.x*6.+cell.y,level),0).rg;
}
// How black this spot is. A bay has burnt or it has not, but what one sees has
// no straight edge anywhere. q is the place in the bay, from -.5 to .5 along
// the wall and up. Smoke rises, so all of it sits a little higher.
float creep(ivec2 corner,vec2 cell,vec2 along,float level,vec2 q,vec2 last,float grain){
  q.y-=.27;
  if(q.y<-.5){q.y+=1.;level-=1.;}
  vec2 t=abs(q),aside=clamp(cell+along*sign(q.x),vec2(0.),last);
  float next=level+sign(q.y);
  float black=mix(mix(burnOf(corner,cell,level).g,burnOf(corner,aside,level).g,t.x),
    mix(burnOf(corner,cell,next).g,burnOf(corner,aside,next).g,t.x),t.y);
  return smoothstep(.27,.6,black+(grain-.5)*1.1);
}
// What the smoke leaves on the wall d metres above the head of a window, x
// metres from its middle.
float plume(float x,float halfWidth,float d,float ragged){
  if(d<0.)return 0.;
  float wide=halfWidth+.2+.3*d+.9*ragged;
  return (1.-smoothstep(wide-.7,wide+.2,x))*exp(-d*.3);
}
// Black, with paler streaks where the heat has burnt the soot off again.
void blacken(inout Surface s,vec2 metres,float soot){
  float run=texture(turbulence,metres*vec2(.61,.043)+.3).g*.55+texture(turbulence,metres*vec2(.083,.06)).b*.45;
  vec3 black=mix(vec3(.0065,.006,.0055),vec3(.062,.055,.049),smoothstep(.5,.78,run));
  s.albedo=mix(s.albedo,black,soot);
  s.f0=mix(s.f0,.018,soot);
  s.rough=mix(s.rough,.95,soot);
  s.metal*=1.-soot;
  s.emit*=1.-soot;
}
// Flames in one plane of a room, q in metres, y from 0 at the floor to 1 under
// the ceiling. Slow billows bend the quick tongues.
float tongues(vec2 q,float y,float pace){
  float t=time*pace;
  vec2 bend=texture(turbulence,vec2(q.x*.047,q.y*.028-t*.05)).rg-.5;
  float large=texture(turbulence,vec2(q.x*.11,q.y*.052-t*.17)+bend*.36).g;
  float small=texture(turbulence,vec2(q.x*.37,q.y*.15-t*.41)+bend*.7).r;
  return large*.62+small*.38+.5*(.46-y);
}
vec3 fireLight(float f){
  float g=f*f;
  return f*vec3(.85,.105,.009)+g*vec3(1.7,.62,.095)+g*g*vec3(3.1,2.15,.92);
}
// What burns in a room, seen through its window: tongues close to the pane and
// deeper ones behind them, under a layer of smoke.
vec3 blazeRoom(Site a,vec2 at,float up,float heat){
  vec2 slope=a.ray.xy/a.ray.z,key=vec2(a.bay*3.1+a.lot*17.,a.level*5.3);
  float front=tongues(at+slope*.7+key,up,1.),rear=tongues(at*.83+slope*3.+key+9.,up,.74);
  vec3 c=fireLight(smoothstep(.44,.84,front))+.5*fireLight(smoothstep(.4,.86,rear))+vec3(.17,.021,.002)*(1.-.7*up);
  c*=mix(1.,.2,smoothstep(.5,1.05,up+.9*(rear-.36)));
  float beat=.86+.14*sin(time*(5.1+fract(a.bay*.37)*3.)+a.bay+a.level*2.);
  return c*heat*beat*mix(1.15,.34,nightTime());
}
void burnFacade(inout Surface s,Site a){
  if(blazing<.5)return;
  ivec2 corner=blazeCorner(a.lot);
  if(!blazeHere(corner))return;
  float bay=mod(a.bay,36.),way=floor(dot(paneAxis.xz,vec2(6.,1.))+.5);
  vec2 cell=vec2(floor(bay/6.),mod(bay,6.)),along=abs(way)>3.?vec2(sign(way),0.):vec2(0.,sign(way));
  float grain=texture(turbulence,a.metres*vec2(.079,.051)+a.lot*.17).g*.7+texture(turbulence,a.metres*vec2(.31,.17)).r*.3;
  vec2 own=burnOf(corner,cell,a.level),below=burnOf(corner,cell,a.level-1.);
  float soot=creep(corner,cell,along,a.level,vec2(fract(uv.x),fract(uv.y))-.5,vec2(5.),grain);
  if(soot+own.y+below.y<.004)return;
  bool shop=a.level<.5;
  Layout l=facadeLayout(a);
  if(shop){l.count=1.;l.pier=.55;l.sill=.3;l.head=3.2;l.frame=.06;l.strip=false;l.panes=3.;l.bar=.04;l.rail=0.;}
  vec2 span=vec2(a.width/l.count,4.),pane=vec2(uv.x*l.count,uv.y),spot=fract(pane)*span,hm=a.h*vec2(a.width,4.);
  vec2 size=vec2(span.x-2.*l.pier,l.head-l.sill),p=spot-vec2(.5*span.x,.5*(l.head+l.sill));
  // While it still burns, soot grows from the heads and the edges of the windows.
  float x=abs(p.x),ragged=grain-.5;
  float above=max(plume(x,.5*size.x,spot.y-l.head,ragged)*own.y,plume(x,.5*size.x,spot.y+4.-l.head,ragged)*below.y);
  float edge=1.-smoothstep(.02,.5+.6*grain,length(max(abs(p)-.5*size,0.)));
  soot=clamp(max(soot,max(above,edge*own.y)*(.8+.5*grain)),0.,.985);
  vec3 room=s.emit;
  blacken(s,a.metres,soot);
  if(a.close&&facadePiece!=PANE&&facadePiece!=OPENING)return;
  // Windows, one after another.
  float glass=share(p.x/span.x,(size.x-2.*l.frame)/span.x,hm.x/span.x)*share(p.y/span.y,(size.y-2.*l.frame)/span.y,a.h.y);
  vec2 key=vec2(a.bay*4.+floor(pane.x)+dot(a.along.xz,vec2(.31,.57)),a.level+11.);
  float gone=smoothstep(0.,.07,own.y-.06-.5*hash12(key))*glass*(1.-openOutside(a));
  if(gone<.002)return;
  // The frames stand black before the flames.
  float edgeX=.5*size.x-l.frame,lights=l.panes/(2.*edgeX);
  if(l.panes>1.5)gone*=share((p.x+edgeX)*lights-.5,1.-2.6*l.bar*lights,hm.x*lights);
  float up=clamp((spot.y-l.sill)/size.y,0.,1.);
  vec3 fire=own.x>.004?blazeRoom(a,vec2(fract(uv.x)*a.width,spot.y),up,own.x):vec3(0.);
  // What is left of the room is only just visible.
  s.albedo=mix(s.albedo,vec3(.0035),gone);
  s.normal=normalize(mix(s.normal,N,gone));
  s.f0=mix(s.f0,.002,gone);
  s.rough=mix(s.rough,.97,gone);
  s.ao=mix(s.ao,.3,gone);
  s.emit=mix(s.emit,vec3(luma(room))*vec3(.055,.05,.045)+fire,gone);
}
// Pillars, floors, beams and whatever else stands in a bay that has burnt.
void charParts(inout Surface s){
  if(blazing<.5||mover>.5||device>.5||id>=10.&&id<=15.||id==37.||id==7.)return;
  for(int i=0;i<int(blazing);i++){
    vec2 d=w.xz-blazeBox[i].xy,room=blazeBox[i].zw;
    if(abs(d.x)>room.x+1.1||abs(d.y)>room.y+1.1)continue;
    float h=(w.y-blazeLot[i].w)/4.,level=floor(h);
    if(level<0.||level>${PLACE-1}.)return;
    vec2 last=blazeLot[i].yz-1.,place=(d/room*.5+.5)*(last+1.),cell=clamp(floor(place),vec2(0.),last);
    // Along the wall that is nearest.
    bool east=abs(d.x)/room.x>abs(d.y)/room.y;
    vec2 along=east?vec2(0.,1.):vec2(1.,0.),metres=vec2(w.x+w.z,w.y);
    vec2 q=vec2(clamp(dot(place-cell,along)-.5,-.5,.5),h-level-.5);
    float grain=texture(turbulence,metres*vec2(.079,.051)).g*.7+texture(turbulence,metres*vec2(.31,.17)).r*.3;
    float soot=creep(blazeCorner(blazeLot[i].x),mod(cell,6.),along,level,q,min(last,vec2(5.)),grain);
    if(soot>.004)blacken(s,metres,soot*.985);
    return;
  }
}
`
