import {glyph,lettersGLSL} from './airfield-letters.js'

// Everything that is painted on runways, lanes and stands. All of it returns the
// share of a pixel that the paint covers, so lines grow faint with the distance and
// never flicker. Needs airfield-plan.js and the tools of streets.js.
const id=c=>glyph(c)
const runwayPaint=`
// Seen by the pilot who comes in at the nearer end: u metres behind the threshold, v
// to his right. The names are 09L and 27R in the north, 09R and 27L in the south.
float runwayPaint(vec2 q,bool south,float px,out float yellow){
  float u=RUNWAY_END-abs(q.x),v=q.x<0.?q.y:-q.y,e=abs(v),c;
  yellow=0.;
  if(u<0.){
    // Nobody rolls on the paving beyond the ends: chevrons.
    float t=-u-e*.85;
    if(e<27.&&-u<56.)yellow=inside(abs(fract(t/14.)-.5)*14.-.5,px*1.3)*step(-2.,t);
    return 0.;
  }
  c=stripe(e-RUNWAY_HALF+1.,.45,px);
  c=max(c,stripe(u-1.,.6,px)*step(e,RUNWAY_HALF-.6));
  if(u<46.)c=max(c,inside(abs(u-26.)-18.,px)*inside(abs(fract((e-2.6)/3.5+.5)-.5)*3.5-.88,px)*step(1.6,e)*step(e,21.2));
  else if(u<94.){
    bool west=q.x<0.;
    float sd=1e3;
    if(u<70.)sd=fieldLetter(vec2(v+2.6,u-51.),west!=south?${id('L')}:${id('R')},vec2(5.2,16.));
    else sd=v<0.?fieldLetter(vec2(v+7.,u-74.),west?0:2,vec2(5.2,17.)):fieldLetter(vec2(v-1.8,u-74.),west?9:7,vec2(5.2,17.));
    c=max(c,inside(sd-.8,px));
  }else{
    c=max(c,stripe(v,.45,px)*inside(abs(mod(q.x+30.,60.)-30.)-18.,px)*step(103.,u));
    // Where to touch down: two broad blocks, and pairs of bars around them.
    c=max(c,inside(max(abs(u-326.)-26.,abs(e-13.)-4.),px));
    vec2 at=u<250.?vec2(150.,3.):u<520.?vec2(450.,2.):u<680.?vec2(600.,2.):vec2(750.,1.);
    float k=clamp(floor((e-8.4)/3.3),0.,at.y-1.);
    c=max(c,inside(max(abs(u-at.x)-11.3,abs(e-9.9-3.3*k)-.9),px));
  }
  return c;
}
// Black streaks of the tyres that touch down here.
float fieldRubber(vec2 q,bool south){
  float u=RUNWAY_END-abs(q.x),e=abs(q.y);
  float zone=smoothstep(120.,300.,u)*(1.-smoothstep(400.,880.,u));
  if(zone<=0.||e>20.)return 0.;
  float t=dot(texture(turbulence,vec2(q.x*.0031,q.y*.17)).rg,vec2(.6,.4))+.35*(texture(turbulence,vec2(q.x*.011,q.y*.61)).b-.5);
  float tracks=exp(-sq((e-4.7)/2.3))+.5*exp(-sq(e/6.5));
  return clamp(zone*tracks*smoothstep(.3,.66,t)*(south?1.5:.95),0.,.93);
}
`
const lanePaint=`
// Lines of the lanes in yellow; white and red parts go to the other two.
float lanePaint(vec2 p,Field f,float px,out float white,out float red){
  white=red=0.;
  bool runway=abs(f.run.x)<RUNWAY_END&&abs(f.run.y)<RUNWAY_HALF;
  float c=f.lane<3.||f.apron<0.?inside(f.line-.14,px):0.;
  if(runway)return c;
  // Two lines along the edge, on the lane itself.
  if(f.apron>0.)c=max(c,stripe(f.lane+.42,.075,px)+stripe(f.lane+.72,.075,px));
  else c=max(c,(stripe(f.apron+.42,.075,px)+stripe(f.apron+.72,.075,px))*step(-1.,f.apron)*step(0.,f.lane+LANE_HALF));
  // Nobody crosses this pattern without a word from the tower: two whole lines on
  // the side where he waits, two broken ones towards the runway.
  float s=abs(f.run.y)-HOLD_AT,across=p.x-f.column.y;
  if(s>-2.&&s<48.&&f.column.x<LANE_HALF+6.&&f.lane<-.3){
    float broken=inside(abs(fract(p.x/1.8)-.5)*1.8-.45,px);
    c=max(c,stripe(s-.45,.16,px)+stripe(s-1.05,.16,px)+(stripe(s+.15,.16,px)+stripe(s+.75,.16,px))*broken);
    if(s>3.)c=max(c,stripe(f.column.x-.46,.08,px)*inside(abs(fract(s/3.6)-.5)*3.6-1.35,px));
    // The name of the runway in white on red, left of the line for him who comes.
    vec2 q=vec2(f.run.y<0.?-across:across,s-2.6);
    if(q.x<-1.7&&q.x>-9.9&&q.y>0.&&q.y<3.8){
      red=1.;
      vec2 at=vec2(q.x+9.4,3.4-q.y);
      float slot=floor(at.x/1.08);
      if(slot>=0.&&slot<7.&&at.y>0.){
        bool south=p.y>1204.;
        int k=int(slot);
        // The left number is that of the end on the left.
        if(f.run.y<0.)k=k<3?k+4:k>3?k-4:3;
        int which=k==0?0:k==1?9:k==2?(south?${id('R')}:${id('L')}):k==3?${id('-')}:k==4?2:k==5?7:south?${id('L')}:${id('R')};
        white=inside(fieldLetter(vec2(at.x-slot*1.08-.17,at.y-.35),which,vec2(.66,2.4))-.13,px);
      }
    }
  }
  return c;
}
`
const standPaint=`
struct Paint{float yellow,white,red,black,tyre,oil;};
// The places where planes park. Each plane rolls in along its line and stops with
// its nose wheel on a bar; what is inside the red line stays free of vehicles.
Paint standPaint(vec2 p,float px){
  Paint a=Paint(0.,0.,0.,0.,0.,0.);
  for(int i=0;i<FIELD_STANDS;i++){
    vec4 s=FIELD_STAND[i],m=FIELD_STAND_MORE[i];
    vec2 d=p-s.xy;
    // The plane looks along +y and has its right wing at +x.
    vec2 q=s.z<.5?vec2(d.x,-d.y):s.z<1.5?vec2(d.y,d.x):s.z<2.5?vec2(-d.x,d.y):vec2(-d.y,-d.x);
    float wing=m.x,nose=s.w,e=abs(q.x),reach=abs(m.y),t=q.y+reach;
    if(e>max(wing+12.,33.)||q.y>nose+6.||t<-1.)continue;
    float lead=q.y<nose*.62?e:1e3;
    bool remote=m.y<0.;
    if(reach>32.&&t<32.&&e<32.)lead=min(lead,abs(length(32.-vec2(e,t))-32.));
    a.tyre=max(a.tyre,exp(-sq((lead-2.7)/.8)));
    // Oil drips below the engines and where the hydraulics are.
    a.oil=max(a.oil,exp(-sq((e-wing*.33)/2.1)-sq((q.y-nose*.26)/3.6))+.8*exp(-sq(e/1.7)-sq((q.y+nose*.1)/6.)));
    a.yellow=max(a.yellow,inside(lead-.14,px));
    a.black=max(a.black,inside(lead-.3,px));
    a.yellow=max(a.yellow,inside(max(abs(q.y-nose*.62)-.16,e-1.5),px));
    // The red line follows the shape of the plane: broad at the wings, narrow at the nose.
    float body=max(max(e-wing-2.5,abs(q.y+1.)-nose-1.),e+q.y*.9-wing*.55-nose*.9);
    a.red=max(a.red,stripe(body,.11,px)*(q.y<-nose+2.?inside(abs(fract(q.x/2.)-.5)*2.-.6,px):1.));
    a.white=max(a.white,stripe(abs(body)-.2,.06,px)*step(-nose+2.,q.y));
    // Nothing is parked under the bridge: a field of red strokes beside the nose.
    vec2 h=vec2(q.x+wing*.62,q.y-nose*.62);
    float field=max(abs(h.x)-wing*.24,abs(h.y)-3.4);
    if(!remote)a.red=max(a.red,max(stripe(field,.1,px),inside(field,px)*stripe((fract((h.x+h.y)/1.6)-.5)*1.6,.16,px)));
    // Its name in yellow on black, readable for the pilot who turns in.
    vec2 n=q-(remote?vec2(wing*.3+.6,nose*.45):vec2(2.,-nose-8.5));
    if(n.x>0.&&n.x<5.&&n.y>0.&&n.y<4.2){
      a.black=1.;
      bool first=n.x<2.5;
      float sd=fieldLetter(vec2(n.x-(first?.55:2.95),n.y-.6),int((first?m.z:m.w)+.5),vec2(1.45,3.));
      a.yellow=max(a.yellow,inside(sd-.2,px));
    }
  }
  for(int i=0;i<FIELD_YARDS;i++)a.white=max(a.white,stripe(boxEdge(p,FIELD_YARD[i]),.07,px));
  return a;
}
// Roads for the vehicles between the stands: whole white edges, a broken middle, and
// a pattern of blocks where they cross the way of the planes.
float roadPaint(vec2 p,float px){
  float c=0.;
  for(int i=0;i<FIELD_ROADS;i++){
    vec4 b=FIELD_ROAD[i];
    float sd=boxEdge(p,b);
    if(sd>.4)continue;
    vec2 size=b.zw-b.xy,mid=p-.5*(b.xy+b.zw);
    bool wide=size.x>size.y;
    float across=wide?mid.y:mid.x,along=wide?mid.x:mid.y,half_=.5*min(size.x,size.y);
    c=max(c,stripe(abs(across)-half_+.15,.08,px)*step(abs(along),.5*max(size.x,size.y)));
    c=max(c,stripe(across,.07,px)*inside(abs(fract(along/6.)-.5)*6.-1.5,px));
  }
  return c;
}
`
export const airfieldPaintGLSL=lettersGLSL+runwayPaint+lanePaint+standPaint
