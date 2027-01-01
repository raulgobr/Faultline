import {airfieldPaintGLSL} from './airfield-paint.js'

// The ground of the airport in one layer: runways, lanes, aprons, what is painted on
// them, and the mown grass between. A place asks airfield-plan.js where it lies. Needs
// everything of streets.js, greens.js and terrain.js.
export const airfieldGroundGLSL=airfieldPaintGLSL+`
// The mower goes up and down beside the runways: every second strip lies the other way.
float mowing(vec2 p){
  float lane=p.y/11.,k=floor(lane),e=.5-abs(fract(lane)-.5);
  return 1.+.13*(mod(k,2.)*2.-1.)*smoothstep(0.,.03,e);
}
// Two shallow ditches lead the rain away between the runways. How deep, and the way down.
vec2 ditchAt(vec2 p,float hard){
  if(abs(p.x)>905.||hard<3.)return vec2(0.);
  float t=p.y-(p.y<1204.?1149.:1262.)-1.6*sin(p.x*.013);
  if(abs(t)>3.4)return vec2(0.);
  float ends=smoothstep(3.,7.,hard);
  return vec2(1.-smoothstep(.5,3.4,abs(t)),-sign(t)*smoothstep(.35,1.2,abs(t))*(1.-smoothstep(2.4,3.4,abs(t))))*ends;
}
void mownSurface(inout Surface s,vec2 p,vec4 d,float px,float hard){
  vec4 broad=texture(turbulence,BROAD*p),mid=texture(turbulence,MID*p),fine=texture(turbulence,p*1.1);
  vec4 wide=texture(turbulence,p*.0041+.37);
  Grain g=grain(GRASS,p,1.4,1.7,d);
  float dry=smoothstep(.46,.68,wide.r*.6+broad.b*.4);
  vec3 tone=turfTone(p,broad,mid).rgb;
  tone=mix(tone,vec3(.150,.140,.058)*(.8+.4*mid.r),dry*.62);
  vec2 ditch=ditchAt(p,hard);
  tone=mix(tone,vec3(.040,.066,.020),ditch.x*.7);
  s.albedo=tone*mix(vec3(1.),g.tone,.9)*mix(mowing(p),1.,max(ditch.x,.35*dry));
  s.rough=.86;
  s.ao=clamp(.45+.6*luma(g.tone),.4,1.)*(1.-.3*ditch.x);
  vec2 slope=g.slope*.9+(mid.ba-.5)*.35;
  // Bare soil in patches, along the paving, and where a mower or a car turned.
  float worn=(1.-smoothstep(0.,.9,hard))*.75*smoothstep(.32,.6,mid.g)+.45*exp(-sq((hard-2.7-mid.r*.8)/.28))*smoothstep(.45,.7,broad.a);
  float bare=max(turfBare(broad,mid,fine.g+worn),worn*smoothstep(.3,.6,fine.b));
  bare=max(bare,smoothstep(.76,1.,ditch.x));
  Grain earth=still(SOIL,p,1.3,d);
  float under=1.-smoothstep(3.,quality>1.5?17.:quality>.5?12.:8.,dist);
  s.albedo*=mix(vec3(1.),vec3(.62,.60,.66),under);
  s.ao*=mix(1.,.72,under);
  s.albedo=mix(s.albedo,vec3(.105,.08,.053)*earth.tone*(1.-.35*ditch.x),bare);
  slope=mix(slope,earth.slope,bare);
  slope.y+=ditch.y*.34;
  s.normal=normalize(N+EAST*slope.x+SOUTH*slope.y);
  s.kind=bare<.5?1:0;
  if(climate.z>0.){
    s.albedo*=1.-.3*climate.z;
    s.rough=mix(s.rough,.55,climate.z*.8);
  }
  // Water stands at the bottom of a ditch and shows the sky.
  float stream=smoothstep(.93,.975,ditch.x+(mid.r-.5)*.13);
  if(stream>0.){
    s.albedo=mix(s.albedo,vec3(.017,.022,.016),stream);
    s.rough=mix(s.rough,.07,stream);
    s.ao=mix(s.ao,.85,stream);
    s.normal=normalize(mix(s.normal,N+(EAST*(fine.a-.5)+SOUTH*(fine.b-.5))*.035,stream));
  }
}
// Channels below iron grates lead the rain from the concrete, between the wings of the
// planes. Around them, and in broad blotches, lies what ten years have left.
void apronWear(inout Street r,vec2 p,float px){
  vec4 wide=texture(turbulence,p*.0057+.21);
  float dirt=smoothstep(.42,.66,wide.r*.55+r.mid.g*.45);
  r.albedo*=(1.06-.26*dirt)*mix(vec3(1.),vec3(1.,.97,.90),dirt);
  // One slab in thirty has been mended with asphalt, and its edge was sealed.
  vec2 slab=p/7.5+vec2(.5,.13);
  vec4 h=hash42(floor(slab)+19.);
  vec2 q=abs(fract(slab)-.5)-.5*(.35+.6*h.yz);
  float patch_=step(h.x,.034)*inside(max(q.x,q.y)*7.5+(r.mid.b-.5)*.5,px);
  r.albedo=mix(r.albedo,vec3(.052,.051,.049)*(.7+.6*r.mid.a),patch_);
  float t=min(min(abs(p.y-668.),abs(p.y-764.5)),min(abs(p.y-831.5),abs(p.y-881.5)));
  if(t<3.){
    r.albedo*=1.-.20*exp(-sq(t/1.1))*(.4+r.mid.r);
    float frame=inside(t-.46,px),bars=inside(.018-abs(fract(p.x/.07)-.5)*.07,px),grate=inside(t-.2,px);
    r.albedo=mix(r.albedo,vec3(.29,.285,.27),frame*.8);
    r.albedo=mix(r.albedo,mix(vec3(.006),vec3(.075,.066,.06),mix(bars,.55,smoothstep(.01,.05,px))),grate);
    r.rough=mix(r.rough,.5,grate);
  }
}
void fieldPaved(inout Surface s,Field f,vec2 p,vec4 d,float px){
  Lane l=fieldLane(p,d);
  Street r=asphalt(p,d,l,true);
  bool south=p.y>1204.,runway=abs(f.run.x)<RUNWAY_END&&abs(f.run.y)<RUNWAY_HALF,apron=f.apron<0.&&!runway,road=f.road<0.&&f.lane>0.;
  if(apron||runway&&south){slabWear(r,p,d,px,apron?1.:.25);if(apron)apronWear(r,p,px);}
  else{
    float seam=(.5-abs(fract((f.along&&!runway?p.x:p.y)/3.52)-.5))*3.52;
    if(f.ring>0.)r.albedo*=1.-.5*inside(seam-.012,px);
    if(runway)r.albedo*=.92;
    else if(f.lane<0.||road)r.albedo*=1.16;
    else{
      // Shoulders carry nothing: old, black, with weeds in their cracks.
      r.albedo*=.72;
      float weed=smoothstep(.62,.74,r.mid.g*.6+r.mid.a*.4)*smoothstep(-2.6,-.2,f.hard);
      r.albedo=mix(r.albedo,vec3(.05,.075,.022),weed*.7);
      r.rough=mix(r.rough,.95,weed);
    }
  }
  // Wheels of a hundred planes a day, left and right of the line.
  float wheel=(exp(-sq((f.line-2.7)/1.3))+.7*exp(-sq(f.line/.5)))*(.35+.9*r.mid.r)*(runway?.3:1.);
  r.albedo*=1.-.30*clamp(wheel,0.,1.);
  r.tyre=max(r.tyre,.6*wheel);
  float yellow=0.,white=0.,red=0.,black=0.;
  if(f.strip<0.){
    white=runwayPaint(f.run,south,px,yellow);
    if(runway){
      // Fine grooves across the runway lead the rain to its sides.
      float groove=stripe(fract(p.x/.05)*.05-.025,.005,px)*(1.-smoothstep(.006,.02,px));
      r.albedo*=1.-.45*groove;
      r.low-=.35;
    }
  }
  float w1,r1,lanes=lanePaint(p,f,px,w1,r1);
  if(apron&&f.apron<-.3){
    Paint a=standPaint(p,px);
    float drip=a.oil*smoothstep(.40,.62,r.mid.r*.35+r.mid.b*.4+r.mid.a*.25),trace=a.tyre*(.25+.9*r.mid.g);
    r.albedo*=(1.-.72*clamp(drip,0.,1.))*(1.-.34*clamp(trace,0.,1.));
    r.rough-=.25*clamp(drip,0.,1.);
    r.tyre=max(r.tyre,.5*trace);
    lanes=max(lanes,a.yellow);
    w1=max(w1,max(a.white,roadPaint(p,px)*step(1.,f.line)));
    r1=max(r1,a.red);
    black=max(a.black,inside(f.line-.3,px));
  }
  else if(road)w1=max(w1,roadPaint(p,px));
  // Where the runway begins its white bars are the only thing to be seen.
  yellow=max(yellow,runway&&RUNWAY_END-abs(f.run.x)<47.?0.:lanes);
  white=max(white,w1);
  red=max(red,r1);
  if(max(max(yellow,white),max(red,black))>0.){
    vec2 at=vec2(p.x+p.y*.31,p.y);
    float stays=paintLeft(r,at,.06,-.12,px);
    layPaint(r,vec3(.018),black*mix(1.,stays,.6));
    layPaint(r,vec3(.44,.045,.028),red*stays);
    layPaint(r,vec3(.66,.38,.045),yellow*stays);
    layPaint(r,vec3(.63,.62,.585),white*stays);
  }
  if(runway){
    float rubber=fieldRubber(f.run,south);
    r.albedo=mix(r.albedo,vec3(.0165,.016,.0165),rubber);
    r.rough=mix(r.rough,.6,rubber);
  }
  layStreet(s,r,p,l,1.);
  // The floods of the masts reach much further than the lamps of a street, see
  // lamp-field.js. What they throw on the concrete is worked out here.
  if(apron&&climate.x>0.){
    float pool=0.;
    for(int i=0;i<FIELD_MASTS;i++){
      vec2 to=p-FIELD_MAST[i];
      pool+=1./(1.+dot(to,to)*.0011);
    }
    s.emit+=s.albedo*vec3(1.,.90,.72)*.55*max(0.,pool-.12)*climate.x*lampLevel()*mains(p);
  }
}
void fieldSurface(inout Surface s){
  vec2 p=w.xz;
  vec4 d=spread(p);
  if(N.y<.5){s.albedo=vec3(.07,.06,.05);s.rough=.95;return;}
  float px=max(length(d.xy),length(d.zw));
  Field f=fieldAt(p);
  // Grass creeps over the edge of the paving.
  float ragged=(texture(turbulence,p*.37).g-.5)*.3+(texture(turbulence,p*1.9).r-.5)*.12;
  float turf=clamp(.5+(f.hard+ragged)/max(px,.03),0.,1.);
  if(turf<=0.){fieldPaved(s,f,p,d,px);return;}
  if(turf<1.){
    Surface paved=s;
    fieldPaved(paved,f,p,d,px);
    mownSurface(s,p,d,px,f.hard);
    s.albedo=mix(paved.albedo,s.albedo,turf);
    s.rough=mix(paved.rough,s.rough,turf);
    s.ao=mix(paved.ao,s.ao,turf);
    s.normal=normalize(mix(paved.normal,s.normal,turf));
    if(turf<.5)s.kind=paved.kind;
    return;
  }
  mownSurface(s,p,d,px,f.hard);
}
// A panel of a lit sign, its words are in its colour, see airfield-letters.js.
void fieldSign(inout Surface s){
  if(face.z<.95)discard;
  ivec3 c=ivec3(toDisplay(base)*255.+.5);
  int code=c.r*65536+c.g*256+c.b,kind=code>>20;
  float px=pixelSize(),slots=floor((size.x-.1)/.5),x=local.x/.5+slots*.5,ink=0.;
  int k=int(floor(x));
  if(k>=0&&k<int(slots)){
    int which=(code>>(15-5*k))&31;
    if(which<FIELD_GLYPHS)ink=inside(fieldLetter(vec2((fract(x)-.5)*.5+.16,local.y+.31),which,vec2(.32,.62))-.058,px);
  }
  vec3 ground=kind==0?vec3(.52,.022,.016):kind==2?vec3(.80,.50,.025):vec3(.012),words=kind==0||kind==3?vec3(.86):kind==1?vec3(.86,.56,.03):vec3(.012);
  if(kind==1)ink=max(ink,stripe(min(size.x*.5-abs(local.x),size.y*.5-abs(local.y))-.05,.018,px));
  vec3 tone=mix(ground,words,ink);
  float dusk=max(climate.x,climate.y*.45);
  s.albedo=min(tone,vec3(.8))*.9;
  s.emit=tone*mix(.35,3.2,dusk)*lampLevel()*mix(.01,1.,mains(w.xz));
  s.rough=.32;
  s.f0=.05;
}
`
