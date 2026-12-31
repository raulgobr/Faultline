// Carriageways, road markings and bridge decks. Everything is laid out in lane
// space: moving traffic runs 1.82 m from the centre line, cars park at 5.48 m,
// stop lines cross 16.8 m past the middle of a block.
import {groundGLSL} from './ground.js'
import {strokes,strokeCount} from './road-letters.js'
import {airfieldGLSL} from './airfield.js'

const lanes=`
struct Lane{
  vec2 at;        // metres across from the centre line, and along the road
  vec2 px;        // size of the pixel in those two directions
  float edge;     // distance from the centre line
  float other;    // distance from the centre line of the crossing road
  float s;        // position in the block, -28 to 28
  float run;      // the same in the direction of travel
  float straight; // 1 between junctions, 0 inside them
  vec2 block;     // address of this stretch for random choices
};
Lane laneAt(vec2 p,vec4 d,bool deck){
  vec2 q=mod(p+28.,56.)-28.,a=abs(q);
  vec2 px=max(vec2(length(d.xz),length(d.yw)),1e-4);
  bool avenue=deck?abs(p.x)<236.:a.x<a.y;
  Lane l;
  l.at=avenue?vec2(q.x,p.y):vec2(q.y,p.x);
  l.px=avenue?px:px.yx;
  l.edge=avenue?a.x:a.y;
  l.other=avenue?a.y:a.x;
  l.s=mod(l.at.y,56.)-28.;
  l.run=l.s*sign(l.at.x)*(avenue?-1.:1.);
  l.straight=deck?1.:smoothstep(7.2,10.8,l.other);
  l.block=avenue?vec2(floor(p.x/56.+.5),floor(p.y/56.)):vec2(floor(p.x/56.)+60.,floor(p.y/56.+.5)+60.);
  return l;
}
// Share of the tyres that pass at a distance from the centre line.
float tyres(float edge){
  return exp(-sq((abs(edge-1.82)-.77)/.24))+.32*exp(-sq((abs(edge-5.48)-.77)/.28));
}
// What lies on the road before water covers it.
struct Street{
  vec3 albedo;
  vec2 slope;
  float rough,ao,f0;
  float low;    // centimetres below the surrounding road
  float tyre;   // wear by wheels
  float fresh;  // younger asphalt that removed the paint
  float grit;   // brightness of the stones
  vec4 mid;     // blotches of 2.5 m down to a few centimetres
};
`

const asphalt=`
// Cast-iron cover with a frame, a dark gap and a raised pattern that tyres
// keep bright. radius in metres.
void ironCover(inout Street r,vec2 d,float radius,float kind,float px,float dirt){
  float q=length(d),whole=inside(q-radius-.045,px);
  if(whole<.004)return;
  float near=1.-smoothstep(.004,.016,px);
  float high;
  vec2 tilt=vec2(0.);
  if(kind<.36){
    vec2 k=d/.052;k.x+=.5*mod(floor(k.y),2.);
    vec2 c=fract(k)-.5;
    float knob=length(c);
    high=1.-smoothstep(.27,.36,knob);
    tilt=c/max(knob,.02)*smoothstep(.22,.3,knob)*(1.-smoothstep(.34,.42,knob));
  }else if(kind<.7){
    float ring=q/.046,spoke=atan(d.y,d.x)*2.5464791;
    float c=abs(fract(ring)-.5);
    high=smoothstep(.12,.2,c)*max(step(.09,abs(fract(spoke)-.5)*q*2.5),step(q,.09));
    tilt=d/max(q,.01)*sign(fract(ring)-.5)*(1.-smoothstep(.05,.1,abs(c-.16)));
  }else{
    vec2 c=abs(fract(d/.075)-.5);
    high=smoothstep(.09,.15,min(c.x,c.y));
    tilt=vec2(sign(fract(d.x/.075)-.5)*step(c.x,.15),sign(fract(d.y/.075)-.5)*step(c.y,.15))*.6;
  }
  high=mix(.62,high,near);
  float rim=stripe(q-radius-.022,.018,px),gap=stripe(q-radius,.0045,px);
  high=mix(high,.9,rim);
  float worn=high*(.45+.55*r.tyre);
  vec3 rust=vec3(.105,.049,.024)*(.7+.6*r.mid.a);
  vec3 iron=mix(mix(vec3(.030,.027,.024),rust,.55*r.mid.b+.2*dirt),vec3(.098,.094,.087),worn);
  r.albedo=mix(r.albedo,mix(iron,vec3(.012),gap),whole);
  r.rough=mix(r.rough,mix(.82,.42,worn),whole);
  r.f0=mix(r.f0,mix(.05,.30,worn),whole);
  r.slope=mix(r.slope,tilt*.42*near,whole);
  r.ao=mix(r.ao,mix(1.,.62+.38*high,near)*(1.-.7*gap),whole);
  r.low=mix(r.low,.35,whole);
  r.grit=mix(r.grit,1.,whole);
}
Street asphalt(vec2 p,vec4 d,Lane l,bool deck){
  float px=max(length(d.xy),length(d.zw)),fine=min(l.px.x,l.px.y);
  float edgePx=max(fine,px*.3);
  vec4 broad=texture(turbulence,mat2(.0171,.0064,-.0064,.0171)*p);
  vec4 mid=texture(turbulence,mat2(.091,-.043,.043,.091)*p+broad.xy*.12);
  Grain g=grain(ASPHALT,p,1.85,2.1,d);
  Street r;
  r.mid=mid;r.grit=luma(g.tone);r.slope=g.slope;r.ao=1.;r.f0=.04;r.fresh=0.;

  // The paver lays one lane at a time, and each strip ages by itself.
  float strip=floor((l.at.x+7.04)/3.52);
  vec4 age=hash42(l.block+vec2(strip*3.7,1.3));
  float tone=mix(.98,mix(.84,1.2,age.x),l.straight);
  tone*=1.+.42*(broad.r-.5)+.3*(mid.r-.5)+.14*(mid.g-.5);
  vec3 tar=mix(vec3(.0735,.0705,.0665),vec3(.0665,.0675,.0705),broad.g)*tone;

  // Wheels polish the stones. Rubber and oil collect where drivers brake.
  float drift=(mid.r-.5)*.26+(broad.b-.5)*.3;
  float here=tyres(l.edge+drift);
  r.tyre=mix(.8*max(here,tyres(l.other+drift)),here,l.straight);
  float queue=l.straight*smoothstep(-9.,14.,l.run)*(1.-smoothstep(16.3,17.3,l.run))*(deck?0.:1.);
  float middle=l.edge-1.82+drift*.5;
  float oil=exp(-sq(middle/.4))*l.straight*(.34+.9*queue)*smoothstep(.27,.68,mid.g*.6+mid.b*.4);
  if(quality>.5){
    vec2 k=p*2.7,cell=floor(k);
    vec3 h=hash32(cell);
    float drop=length(k-cell-.2-.6*h.xy)/2.7-.007-.03*h.z*h.z;
    oil=max(oil,inside(drop,px)*step(.5,h.z)*exp(-sq(middle/.62))*(.35+.6*queue));
  }

  // Fatigue: a net of fine cracks where the base has given way.
  float worn=smoothstep(.55,.78,broad.r*.48+mid.r*.3+broad.a*.12+.13*r.tyre+.12*smoothstep(5.,7.,l.edge)-(deck?.12:0.));
  if(worn>.01&&px<.4){
    Grain c=grain(ASPHALT_PATCHED,p,1.85,1.1,d);
    g.tone=mix(g.tone,c.tone,worn);
    r.slope=mix(r.slope,c.slope*1.2,worn);
    g.rough=mix(g.rough,c.rough,worn);
    r.ao=mix(1.,clamp(.35+.8*luma(c.tone),.4,1.),worn);
  }
  r.albedo=tar*mix(vec3(1.),g.tone,1.12);
  r.rough=g.rough-.17*r.tyre-.2*oil;
  r.albedo*=(1.+.15*r.tyre*(1.-queue))*(1.-.34*r.tyre*queue)*(1.-.52*oil);
  r.low=.55*r.tyre*(.3+1.3*broad.b)+2.1*(mid.r-.5)+2.8*(broad.g-.5)+.5*(mid.g-.5)-.12*(r.grit-1.);

  // Shrinkage cracks cross the road about every eight metres. Most were
  // sealed with hot bitumen, as were long stretches of the lane joints.
  float line=l.at.y/8.1,k=floor(line),road=l.block.x*(l.block.x>30.?0.:1.)+l.block.y*(l.block.x>30.?1.:0.);
  vec4 h=hash42(vec2(k,road+7.));
  float bend=(textureLod(turbulence,vec2(l.at.x*.043+h.x*7.,h.y*5.),0.).r-.5)*2.6
    +(textureLod(turbulence,vec2(l.at.x*.27,h.z*3.),0.).g-.5)*.3;
  float off=(line-k-.5-(h.x-.5)*.4)*8.1-bend;
  float wide=(.018+.03*mid.a)*step(.42,h.y);
  float alive=step(h.w,.72)*smoothstep(.34,.4,broad.a+.24*sin(l.at.x*.9+h.z*20.));
  float seal=stripe(off,wide,edgePx)*alive;
  float open=stripe(off,.0045,edgePx)*alive*(1.-step(.42,h.y));
  float joint=l.edge-3.5+(mid.b-.5)*.1+(broad.b-.5)*.12;
  float sealed=smoothstep(.5,.56,broad.a*.6+mid.r*.4);
  seal=max(seal,stripe(joint,.019+.02*mid.a,edgePx)*sealed*l.straight);
  open=max(open,stripe(joint,.005,edgePx)*(1.-sealed)*l.straight);
  r.albedo=mix(r.albedo,vec3(.013,.0125,.013),seal*.92);
  r.rough=mix(r.rough,.36,seal);
  r.slope*=1.-.8*seal;
  r.albedo*=1.-.75*open;
  r.ao*=1.-.55*open;

  // Utility cuts: saw-cut trenches with a bitumen seam and younger fill.
  if(!deck){
    int cuts=quality>1.5?4:2;
    for(int i=0;i<cuts;i++){
      vec4 c=hash42(l.block*1.7+vec2(17.3*float(i),5.1)),e=hash42(c.xy*91.+float(i));
      bool across=c.x<.36;
      vec2 at=across?vec2(c.y<.5?-3.56:3.56,mix(-15.5,15.,c.z)):vec2(mix(-5.9,5.9,c.y),mix(-14.,14.,c.z));
      vec2 box=across?vec2(3.5,.3+.42*c.w):vec2(.34+.5*c.w,1.2+7.*e.x*e.x);
      vec2 b=vec2(l.at.x,l.s)-at;
      vec2 sd=abs(b)-box+(mid.a-.5)*.012;
      float fill=inside(sd.x,l.px.x)*inside(sd.y,l.px.y);
      float ring=inside(sd.x-.026,l.px.x)*inside(sd.y-.026,l.px.y)-inside(sd.x+.02,l.px.x)*inside(sd.y+.02,l.px.y);
      if(ring+fill<=0.)continue;
      float young=e.y;
      vec3 tint=mix(vec3(.094,.09,.084),vec3(.035,.0355,.037),young)*(.9+.3*(mid.g-.5));
      r.albedo=mix(r.albedo,tint*mix(vec3(1.),g.tone,.8)*(1.+.1*r.tyre)*(1.-.35*oil),fill);
      r.rough=mix(r.rough,mix(.9,.78,young)-.1*r.tyre,fill);
      r.slope=mix(r.slope,g.slope*.75,fill);
      r.ao=mix(r.ao,1.,fill);
      r.fresh=max(r.fresh,fill*step(.3,young));
      r.low=mix(r.low,r.low+mix(-.5,.9,e.z),fill);
      float bead=clamp(ring,0.,1.)*step(.2,e.w);
      r.albedo=mix(r.albedo,vec3(.013),bead*.85);
      r.rough=mix(r.rough,.38,bead);
    }
    // Covers of the mains below, and small valve caps.
    for(int i=0;i<4;i++){
      vec4 c=hash42(l.block*2.3+vec2(5.7,31.7*float(i)));
      bool cap=i>1;
      vec2 at=vec2((c.x<.5?-1.:1.)*(cap?mix(.6,6.2,c.y):mix(1.2,4.6,c.y)),mix(-14.5,14.,c.z));
      vec2 b=vec2(l.at.x,l.s)-at;
      float reach=cap?.085+.04*c.w:.33+.09*c.w;
      if(max(abs(b.x),abs(b.y))>reach*2.4)continue;
      vec2 frame=abs(b)-reach*(cap?1.5:1.62)+(mid.a-.5)*.02;
      float collar=inside(max(frame.x,frame.y),edgePx)*step(.35,c.w);
      r.albedo=mix(r.albedo,mix(vec3(.05),vec3(.16,.155,.145),step(.72,c.y))*g.tone,collar*.85);
      r.fresh=max(r.fresh,collar);
      ironCover(r,b,reach,fract(c.w*7.3),edgePx,c.x);
      r.fresh=max(r.fresh,inside(length(b)-reach-.04,edgePx));
    }
  }

  // Dust, leaf mould and brake dirt settle along the kerb.
  float kerb=smoothstep(5.7,7.02,l.edge)*(.25+.75*l.straight);
  r.albedo=mix(r.albedo,vec3(.066,.058,.048)*(.7+.6*mid.b),kerb*clamp(.16+.95*(mid.g-.3),0.,.8));
  r.rough=clamp(mix(r.rough,.93,kerb*.5),.2,1.);
  return r;
}
`

const markings=`
const vec4 STROKE[${strokeCount}]=vec4[${strokeCount}](${strokes});
// Thermoplastic paint. It flakes off along tyre paths and brittle edges, and
// stays longest between the stones. rim is the distance to the edge in metres.
float paintLeft(Street r,vec2 along,float rim,float age,float px){
  vec4 chip=texture(turbulence,along*vec2(1.05,.39)+along.yx*.07);
  float grit=mix(r.grit-1.,0.,smoothstep(.004,.03,px));
  float x=.5+.55*(r.mid.b-.5)+.95*(chip.a-.5)+.6*(chip.g-.5)-.34*grit
    -.42*r.tyre-age-.24*(1.-smoothstep(0.,.03,rim));
  return smoothstep(-.02,.2,x)*(1.-.94*r.fresh);
}
void layPaint(inout Street r,vec3 pigment,float cover){
  vec3 dirty=pigment*(1.-.34*r.tyre)*(.8+.4*r.mid.g)*mix(1.,clamp(r.grit,.4,1.5),.38);
  r.albedo=mix(r.albedo,dirty,cover);
  r.rough=mix(r.rough,.64,cover);
  r.slope*=1.-.45*cover;
  r.low-=.28*cover;
}
float strokeAt(vec2 p,vec2 a,vec2 b){
  vec2 t=b-a;
  return length(p-a-t*clamp(dot(p-a,t)/max(dot(t,t),1e-6),0.,1.));
}
// Signed distance to one letter of BUS ONLY, .44 m wide and 2.3 m long.
float letter(vec2 p,int which){
  float sd=1e3;
  for(int i=0;i<6;i++){
    vec4 s=STROKE[which*6+i]*vec4(.44,2.3,.44,2.3);
    sd=min(sd,strokeAt(p,s.xy,s.zw));
  }
  return sd-.088;
}
// Arrow along +y, 3 m long. turn bends its head to one side.
float arrow(vec2 p,float turn){
  if(abs(turn)<.5){
    vec2 head=vec2(abs(p.x),p.y-.55);
    float tip=max(dot(head,vec2(.9285,.3714))-.3528,-head.y);
    return min(max(abs(p.x)-.065,abs(p.y+.45)-1.05),tip);
  }
  p.x*=sign(turn);
  float shaft=max(abs(p.x)-.065,abs(p.y+.62)-.88);
  vec2 bend=p-vec2(.45,.26);
  float arc=bend.x<0.&&bend.y>0.?abs(length(bend)-.45)-.075:1e3;
  float neck=max(abs(p.x-.52)-.1,abs(p.y-.71)-.075);
  vec2 head=vec2(p.x-.6,abs(p.y-.71));
  float tip=max(dot(head,vec2(.45,.893))-.3,-head.x);
  return min(min(shaft,arc),min(neck,tip));
}
// Paint that has no geometry of its own: a red bus lane with its legend, and
// lane arrows ahead of the stop lines.
void paintedLanes(inout Street r,Lane l,vec2 p){
  float px=max(l.px.x,min(l.px.y,l.px.x*3.));
  bool island=p.y> -240.;
  bool bus=island&&l.block.x<30.&&l.at.x>0.&&(l.block.x==0.||l.block.x== -2.);
  float legend=0.;
  if(bus&&l.edge>3.4){
    float lane=inside(abs(l.edge-5.12)-1.5,l.px.x)*inside(10.9-l.other,l.px.y);
    if(lane>0.){
      layPaint(r,vec3(.108,.034,.027),lane*paintLeft(r,l.at,.05,.17,px)*.88);
      vec2 q=vec2(l.edge-5.12,l.run+7.);
      if(abs(q.x)<1.3&&q.y>0.&&q.y<5.6){
        bool only=q.y>2.9;
        float pitch=.7,count=only?4.:3.;
        float slot=floor(q.x/pitch+count*.5);
        if(slot>=0.&&slot<count){
          vec2 at=vec2(q.x-(slot-count*.5+.5)*pitch+.22,q.y-(only?3.1:.2));
          legend=inside(letter(at,int(slot)+(only?3:0)),px);
        }
      }
    }
  }
  float pick=hash12(l.block*3.1+vec2(l.at.x<0.?0.:11.,2.));
  if(l.straight>.5&&pick>.36&&l.edge<3.4&&abs(l.run-8.6)<2.){
    float turn=pick>.84?1.:pick>.68?-1.:0.;
    legend=max(legend,inside(arrow(vec2(l.edge-1.82,l.run-8.6),turn),px));
  }
  if(legend>0.)layPaint(r,vec3(.58,.57,.535),legend*paintLeft(r,l.at,.05,.06,px));
}
`

const surfaces=`
// Water runs off the crown of the road and stands along the kerb, in wheel
// ruts and in sunken repairs.
void layStreet(inout Surface s,Street r,vec2 p,Lane l,float level){
  s.albedo=r.albedo;
  s.rough=clamp(r.rough,.2,1.);
  s.ao=r.ao;
  s.f0=r.f0;
  s.normal=normalize(N+(EAST*r.slope.x+SOUTH*r.slope.y)*level);
  cleared=r.tyre*l.straight*step(l.edge,3.4)*.9;
  float wet=max(climate.z,drenched(p))*level;
  if(wet<=0.)return;
  float grade=textureLod(turbulence,vec2(l.at.y*.021,l.block.x*.37+l.block.y*.11+sign(l.at.x)*.2),0.).r;
  float gutter=wet*1.1+3.4*(grade-.42)-2.3*max(0.,7.06-l.edge)-(1.-l.straight)*2.;
  float depth=max(r.low+1.5*wet-1.62,gutter);
  depth-=.1*(r.grit-1.);
  float soak=max(smoothstep(.62,1.,wet),smoothstep(-1.5+.55*wet,-.12,depth));
  flood(s,depth,soak*min(1.,wet*3.),.5,.40-.05*r.tyre);
}
void roadSurface(inout Surface s){
  vec2 p=w.xz;
  vec4 d=spread(p);
  bool open=openField();
  Lane l;
  if(open)l=fieldLane(p,d);else l=laneAt(p,d,false);
  if(N.y<.5){s.albedo=vec3(.05);s.rough=.95;return;}
  Street r=asphalt(p,d,l,open);
  if(open)fieldWear(r,p,d);
  else paintedLanes(r,l,p);
  layStreet(s,r,p,l,1.);
}
// The asphalt topping of a bridge. Its grain stays on the slab as it falls.
void deckSurface(inout Surface s){
  streetPart=true;
  float level=smoothstep(.935,.999,N.y);
  vec2 p=mix(plane,w.xz,level);
  vec4 d=spread(p);
  Lane l=laneAt(p,d,true);
  if(abs(face.y)<.5){s.albedo=vec3(.045);s.rough=.95;return;}
  l.straight*=level;
  Street r=asphalt(p,d,l,true);
  layStreet(s,r,p,l,level);
}
vec2 center2(){return w.xz-local.xz;}
// Lines, crossings, courts and small painted tabs.
void markSurface(inout Surface s){
  bool flat_=N.y>.9;
  // Real paint is thinner than its box, so the box shows only its top.
  if(!flat_&&w.y<.06&&w.y>0.)discard;
  if(!flat_||w.y>1.6||w.y<-.4){
    s.albedo*=.75;
    s.rough=.7;
    return;
  }
  vec2 p=w.xz;
  vec4 d=spread(p);
  float px=max(length(d.xy),length(d.zw));
  Lane l=laneAt(p,d,w.y>.05&&(abs(p.x)>236.||p.y< -236.&&p.y> -462.||p.y>236.));
  vec2 half_=.5*size.xz,here=abs(local.xz);
  float rim=min(half_.x-here.x,half_.y-here.y);
  Street r=asphalt(p,d,l,true);
  if(w.y>.2){
    // Acrylic colour coat on courts, tracks and door mats.
    r.tyre=0.;
    r.low=2.2*(r.mid.r-.5);
    bool field=p.y>609.;
    layPaint(r,base*(field?.74:.82),.93*smoothstep(.05,.4,paintLeft(r,l.at,.05,field?.16:-.4,px)));
    r.rough=.74;
    if(field)r.albedo=mix(r.albedo,vec3(.018),.8*runwayRubber(p));
    l.edge=0.;l.straight=1.;
  }else layPaint(r,base*vec3(.84,.85,.86),paintLeft(r,l.at,rim,.02+.2*hash12(floor(center2()*.37)),px));
  layStreet(s,r,p,l,1.);
}
`
export const streetsGLSL=groundGLSL+lanes+asphalt+airfieldGLSL+markings+surfaces
