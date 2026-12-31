// Where a pixel sits on its building, and how that building divides a bay.
// A storey-tall merged panel and a single tile address the same bays, so the
// windows never change when the level of detail does.
export const facadeLayoutGLSL=`
const int CURTAIN=0,GRID=1,STONE=2,PIERS=3,DECO=4,STEEL=5,BRICKWORK=6;

struct Site{
  int family;      // one of the constants above
  bool brick;      // apartment house, also on its shop floor
  float level;     // storey, 0 at the street
  bool plain;      // street storey with the windows of the storeys above
  bool hall;       // wall behind a street door: shows a hall until the house opens
  float lot;       // building number
  float bay;       // room address: 36 per building
  vec4 luck;       // four random numbers of the building
  vec3 along,up;   // facade axes in the world
  vec3 ray;        // view direction: along, up, into the wall
  vec3 light;      // direction to the sun: along, up, out of the wall
  vec2 metres;     // wall coordinates for textures
  float width;     // width of a bay in metres
  vec2 h;          // half a pixel, in bays and storeys
  float damage;    // 0, or the edge that took the shock: left, right, bottom, top
  bool released;   // part of a falling section, without power
  bool close;      // has real relief instead of a drawn one, see facade-close.js
};
struct Layout{
  float count;     // openings across a bay
  float pier;      // half the wall between two openings, metres
  float sill,head; // the opening, metres above the floor
  float recess;    // how far the glass sits behind the wall
  bool strip;      // the opening runs on past the floors, with a panel between two windows
  float frame;     // width of the window frame
  float panes,bar; // lights side by side in one opening, half width of the bars between them
  float rail;      // height of a cross bar above the floor, 0 without one
  float f0,tilt;   // mirror reflectance of the glass, spread of the pane angles
  vec3 pass;       // share of light that gets through the glass
};

// Share of a pixel inside an opening that repeats once per unit. p is measured
// from the centre of an opening, h is half a pixel. The integral is exact, so
// a facade keeps its ratio of glass to wall at any distance. A pixel grid
// cannot show a pattern of less than two pixels, only slow false waves of it,
// so the share fades to its average there.
float share(float p,float width,float h){
  float hi=p+.5*width+h,lo=hi-2.*h;
  float part=clamp(((floor(hi)-floor(lo))*width+min(fract(hi),width)-min(fract(lo),width))/(2.*h),0.,1.);
  return mix(part,width,smoothstep(.2,.45,h));
}
// The same for one band of the given half width at distance d.
float band(float d,float halfWidth,float h){
  return clamp((d+halfWidth+h)/(2.*h),0.,1.)-clamp((d-halfWidth+h)/(2.*h),0.,1.);
}
float over(float d,float h){return clamp(d/(2.*h)+.5,0.,1.);}

Site facadeSite(){
  Site a;
  float part=floor(seed),key=floor(part/1024.),low=mod(part,128.);
  a.level=mod(low,64.);
  a.plain=a.level>62.5;   // see PLAIN in window-holes.js
  a.level=(a.plain?0.:a.level)+floor(uv.y);
  a.brick=low>=64.;
  a.family=a.brick&&(a.plain||a.level>.5)?BRICKWORK:int(id)-10;
  a.along=paneAxis;
  a.up=cross(N,paneAxis)*sign(face.z);
  a.bay=mod(key,4096.)-1.+floor(uv.x)*floor(dot(paneAxis.xz,vec2(6.,1.))+.5);
  a.lot=floor(a.bay/36.);
  a.luck=vec4(hash12(vec2(a.lot,3.7)),hash12(vec2(a.lot,19.1)),hash12(vec2(a.lot,41.3)),hash12(vec2(a.lot,67.9)));
  a.ray=vec3(-dot(V,a.along),-dot(V,a.up),max(dot(V,N),.02));
  a.light=vec3(dot(sun,a.along),dot(sun,a.up),dot(sun,N));
  a.released=tint.a<0.;
  a.width=size.x/max(1.,floor(size.x/5.2+.5));
  a.metres=a.released||mover>.5?local.xy+vec2(a.bay,a.level)*vec2(5.2,4.):vec2(dot(w,a.along),w.y);
  a.h=max(.5*vec2(length(vec2(dFdx(uv.x),dFdy(uv.x))),length(vec2(dFdx(uv.y),dFdy(uv.y)))),vec2(1e-4));
  a.damage=floor(mod(part,1024.)/128.);
  // Marks of a close-up, see CLOSE_UP in close-bays.js. Glass and metal towers
  // and the shops paint theirs like the flat panels.
  a.close=a.damage>5.5&&(a.level>.5||a.plain)&&(a.family==BRICKWORK||a.family==STONE||a.family==DECO);
  // At the street RIGHT_HALF is the wall behind a door, see doorway() in portal.js.
  a.hall=a.damage>6.5&&a.level<.5&&!a.plain;
  if(a.damage>5.5)a.damage=0.;
  if(a.close&&face.z>-.8){
    // The surfaces of a relief turn every way, the facade does not.
    vec3 front=cross(a.along,vec3(0.,1.,0.));
    a.up=vec3(0.,1.,0.);
    a.ray=vec3(-dot(V,a.along),-V.y,max(dot(V,front),.02));
    a.light=vec3(dot(sun,a.along),sun.y,dot(sun,front));
  }
  return a;
}

// Colour of glass that carries the building's authored tint.
vec3 glassTint(float strength){
  return mix(vec3(1.),base/max(max(base.r,base.g),max(base.b,.01)),strength);
}
// Homes, stone and deco have openings of one size, which the models in
// tools/models/masonry.mjs share.
Layout drawnLayout(Site a){
  vec4 r=a.luck;
  if(a.family==BRICKWORK)return Layout(2.,.62,.69,3.46,.2,false,.07,r.y<.55?1.:2.,.022,2.02,.075,.007,vec3(.66,.69,.67));
  if(a.family==GRID)return Layout(2.,.24+.1*r.x,.68+.42*r.y,3.3,.4+.12*r.z,false,.05,2.,.03,0.,.1,.005,vec3(.4,.42,.41));
  if(a.family==STONE)return Layout(2.,.53,.8,3.12,.28,false,.055,2.,.03,2.46,.085,.006,vec3(.58,.61,.6));
  if(a.family==PIERS)return Layout(r.x<.55?2.:4.,r.x<.55?.3:.17,.74,3.1,.3,true,.045,r.x<.55?2.:1.,.028,0.,.11+.05*r.z,.006,vec3(.34,.33,.31));
  if(a.family==DECO)return Layout(2.,.44,.92,3.2,.3,true,.05,2.,.055,2.55,.08,.006,vec3(.58,.6,.57));
  if(a.family==STEEL)return Layout(4.,.055,.42,3.04,.17,true,.04,1.,.02,0.,.1+.05*r.z,.007,vec3(.36,.36,.36)*glassTint(.3));
  return Layout(r.x<.5?3.:4.,.032,r.y<.55?.05:.78,3.14,.075,true,.032,1.,.02,0.,.14+.11*r.z,.0085,vec3(.46,.49,.5)*glassTint(.35));
}
// A close-up has its glass at the real depth and its frames as geometry.
Layout facadeLayout(Site a){
  Layout l=drawnLayout(a);
  if(a.close&&face.z>-.8){l.recess=.001;l.frame=.001;l.bar=0.;l.rail=0.;}
  return l;
}
`
