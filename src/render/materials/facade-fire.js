import {BAYS,LEVELS} from '../../game/blaze-fire.js'
import {PLACE,PLACES,REACH,ROW} from '../../game/blaze-soot.js'

// A facade on fire. The map says how hot and how black each bay is, see
// blaze-soot.js. Panes burst, the room behind them glows, and soot creeps up
// the wall from the head of every window, also past the floor above. What has
// burnt out stays a black hole in a black wall.
export const facadeFireGLSL=`
uniform sampler2D blazeMap; // heat and soot of every bay
uniform float blazing;      // buildings that have burnt
uniform vec4 blazeBox[${PLACES}]; // their middle and half their size
uniform vec4 blazeLot[${PLACES}]; // lot, bays along x and z, height of the ground floor

// Heat and soot of a bay in xy, of the one below in zw.
vec4 burnAt(float lot,float bay,float level){
  ivec2 corner=ivec2(mod(lot,${ROW}.)*${BAYS}.,floor(lot/${ROW}.)*${LEVELS}.);
  ivec2 at=corner+ivec2(bay,level);
  vec4 burn=vec4(texelFetch(blazeMap,at,0).rg,level>.5?texelFetch(blazeMap,at-ivec2(0,1),0).rg:vec2(0.));
  if(max(burn.y,burn.w)<.004)return vec4(0.);
  // Two buildings can share an address. Only one of them has burnt.
  corner.y+=${PLACE};
  vec4 place=floor(vec4(texelFetch(blazeMap,corner,0).rg,texelFetch(blazeMap,corner+ivec2(1,0),0).rg)*255.+.5);
  vec2 home=vec2(place.x*256.+place.y,place.z*256.+place.w)/16.-${REACH}.;
  return distance(home,w.xz)<120.?burn:vec4(0.);
}
// What the smoke leaves on the wall d metres above the head of a window, x
// metres from its middle.
float plume(float x,float halfWidth,float d,float ragged){
  if(d<0.)return 0.;
  float wide=halfWidth+.2+.3*d+.9*ragged;
  return (1.-smoothstep(wide-.7,wide+.2,x))*exp(-d*.3);
}
// Flames that fill a room, seen through the window. They roll along under the
// ceiling, and what is farther from the eye moves less when it walks past.
vec3 blazeRoom(Site a,vec2 at,float up,float heat){
  vec2 q=at+a.ray.xy/a.ray.z*.9+vec2(a.bay*3.1+a.level*7.7,a.level*1.3);
  float slowly=texture(turbulence,vec2(q.x*.11,q.y*.07-time*.21)).g,fast=texture(turbulence,vec2(q.x*.27+.4,q.y*.16-time*.47)).r;
  float f=slowly*.62+fast*.5+.3*(1.-up)+.12*sin(time*(2.3+fract(a.bay*.37))+a.bay+a.level*2.);
  float body=smoothstep(.5,1.02,f*(.6+.5*heat)),core=body*body*body;
  vec3 c=vec3(.95,.14,.014)*(.05+1.1*body)+vec3(1.,.44,.09)*core*1.7;
  // Smoke hangs under the ceiling and dims whatever burns behind it.
  c*=mix(1.,.3,smoothstep(.55,1.,up+.5*(slowly-.5)));
  return c*heat*mix(.95,.3,nightTime());
}
void burnFacade(inout Surface s,Site a){
  if(blazing<.5)return;
  vec4 burn=burnAt(floor(a.bay/36.),mod(a.bay,36.),a.level);
  if(burn.y+burn.w<.004)return;
  bool shop=a.level<.5;
  Layout l=facadeLayout(a);
  if(shop){l.count=1.;l.pier=.55;l.sill=.3;l.head=3.2;l.frame=.06;l.strip=false;}
  vec2 span=vec2(a.width/l.count,4.),cell=vec2(uv.x*l.count,uv.y),spot=fract(cell)*span,hm=a.h*vec2(a.width,4.);
  vec2 size=vec2(span.x-2.*l.pier,l.head-l.sill),p=spot-vec2(.5*span.x,.5*(l.head+l.sill));
  float grain=texture(turbulence,a.metres*vec2(.13,.055)+a.lot*.17).g,x=abs(p.x),ragged=grain-.5;
  // Soot. Only the part of a window that shows counts, so it fades with distance.
  float own=plume(x,.5*size.x,spot.y-l.head,ragged),under=plume(x,.5*size.x,spot.y+4.-l.head,ragged);
  vec2 rim=max(abs(p)-.5*size,0.);
  float edge=1.-smoothstep(.02,.55+.4*grain,length(rim));
  float soot=burn.y*max(max(own,edge),.5+.5*grain)+burn.w*under;
  soot=clamp(soot*(.86+.5*grain),0.,.97);
  s.albedo=mix(s.albedo,vec3(.021,.019,.018),soot);
  s.f0=mix(s.f0,.03,soot);
  s.rough=mix(s.rough,.94,soot);
  s.emit*=1.-soot;
  // Windows, one after another.
  float glass=share(p.x/span.x,(size.x-2.*l.frame)/span.x,hm.x/span.x)*share(p.y/span.y,(size.y-2.*l.frame)/span.y,a.h.y);
  vec2 key=vec2(a.bay*4.+floor(cell.x)+dot(a.along.xz,vec2(.31,.57)),a.level+11.);
  float gone=smoothstep(0.,.07,burn.y-.06-.5*hash12(key))*glass*(1.-openOutside(a));
  if(gone<.002)return;
  float up=clamp((spot.y-l.sill)/size.y,0.,1.);
  vec3 fire=burn.x>.004?blazeRoom(a,vec2(fract(uv.x)*a.width,spot.y),up,burn.x):vec3(0.);
  // What is left of the room: a black hole with a paler ceiling.
  s.albedo=mix(s.albedo,vec3(.012+.018*up),gone);
  s.normal=normalize(mix(s.normal,N,gone));
  s.f0=mix(s.f0,.02,gone);
  s.rough=mix(s.rough,.95,gone);
  s.ao=mix(s.ao,.35,gone);
  s.emit=mix(s.emit,fire,gone);
}
// Pillars, floors, beams and whatever else stands in a bay that has burnt.
void charParts(inout Surface s){
  if(blazing<.5||mover>.5||device>.5||id>=10.&&id<=15.||id==37.||id==7.)return;
  for(int i=0;i<int(blazing);i++){
    vec2 d=w.xz-blazeBox[i].xy,room=blazeBox[i].zw;
    if(abs(d.x)>room.x+1.1||abs(d.y)>room.y+1.1)continue;
    float h=(w.y-blazeLot[i].w)/4.,level=floor(h);
    if(level<0.||level>${PLACE-1}.)return;
    vec2 many=blazeLot[i].yz,cell=clamp(floor((d/room*.5+.5)*many),vec2(0.),many-1.);
    vec4 burn=burnAt(blazeLot[i].x,cell.x*6.+cell.y,level);
    if(burn.y+burn.w<.004)return;
    float grain=texture(turbulence,vec2(w.x+w.z,w.y)*vec2(.13,.055)).g;
    float soot=clamp(max(burn.y*(.8+.2*(h-level)),burn.w*exp(-1.6*(h-level)))*(.84+.5*grain),0.,.96);
    s.albedo=mix(s.albedo,vec3(.021,.019,.018),soot);
    s.f0=mix(s.f0,.03,soot);
    s.rough=mix(s.rough,.94,soot);
    s.metal*=step(soot,.5);
    s.emit*=1.-soot;
    return;
  }
}
`
