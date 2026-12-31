// Furniture and everything that hangs on a wall inside a building.
export const roomThingsGLSL=`
float roundBox(vec2 p,vec2 b,float r){vec2 q=abs(p)-b+r;return length(max(q,0.))+min(max(q.x,q.y),0.)-r;}
float inkAA(float d,float px){return 1.-smoothstep(-.7*px,.7*px,d);}
void weave(inout Surface s,RoomFace f,vec3 tone,float key){
  vec2 q=f.m/.0021;
  float over_=mod(floor(q.x)+floor(q.y),2.),yarn=(.5-abs(fract(over_>.5?q.x:q.y)-.5))*2.;
  float fine=resolved(.0042,f.px),fuzz=speck(f.m+key,.011,f.px);
  s.albedo=tone*(.92+.16*fuzz+.18*(yarn-.5)*fine+.08*noise2(f.m*5.+key*7.));
  s.rough=.94;
  dent(s,f,vec2(speck(f.m,.0021,f.px),speck(f.m+7.,.0021,f.px))*.5+vec2(noise2(f.m*9.+key)-.5,noise2(f.m*9.+key+4.)-.5)*.10);
}
// What a screen shows. p runs from 0 to 1.
vec3 screenPicture(vec2 p,float kind,vec2 metres,float px){
  vec2 q=p*metres;
  float r=hash12(vec2(kind,3.));
  vec3 c;
  if(kind>=40.){
    // A film: slow bands of sky, hills and a figure.
    float hill=.38+.14*noise2(vec2(p.x*3.+time*.02,kind));
    c=mix(vec3(.10,.22,.42),vec3(.85,.52,.25),smoothstep(1.,.35,p.y));
    c=mix(c,vec3(.04,.07,.05),smoothstep(hill+.01,hill-.01,p.y));
    return mix(c,vec3(.02),step(length((p-vec2(.62,.40))*vec2(3.2,1.7)),.2));
  }
  if(kind>=32.){
    // A slide: title, a chart of bars and a few lines of text.
    c=vec3(.88,.89,.88);
    c=mix(c,vec3(.05,.16,.28),step(.84,p.y));
    float bar=floor(p.x*12.),high=.18+.42*hash12(vec2(bar,kind));
    if(p.x<.55&&p.x>.06&&p.y>.12&&fract(p.x*12.)<.62&&p.y<.12+high)c=mod(bar,3.)<1.?vec3(.80,.32,.10):vec3(.08,.28,.44);
    float row=floor(p.y*18.);
    if(p.x>.62&&p.x<.66+.28*hash12(vec2(row,kind))&&fract(p.y*18.)<.42&&p.y<.72&&p.y>.15)c=vec3(.25);
    return c;
  }
  if(r<.34){
    // A dark editor with coloured lines.
    c=vec3(.012,.015,.02);
    float line=floor(q.y/.0095),at=q.x-.03-.012*floor(4.*hash12(vec2(line,kind)));
    float word=hash12(vec2(floor(at/.017),line+kind*7.)),len=.10+.28*hash12(vec2(line,kind+9.));
    if(at>0.&&at<len*metres.x*2.&&word>.22&&fract(q.y/.0095)<.55)c=mix(vec3(.45,.48,.5),stockHue(word*3.)*.7,.6);
    if(q.x<.022)c=vec3(.03,.035,.05);
  }else if(r<.68){
    // A page of text with a side bar.
    c=vec3(.80,.81,.80);
    float line=floor(q.y/.011),len=.35+.45*hash12(vec2(line,kind));
    if(p.x>.3&&p.x<.3+len*.68&&fract(q.y/.011)<.42&&p.y<.86)c=vec3(.25,.27,.3);
    if(p.x<.2)c=vec3(.10,.20,.30)+.05*step(.5,fract(p.y*9.));
    if(p.y>.92)c=vec3(.08,.10,.12);
  }else{
    // A table of figures.
    c=vec3(.84);
    vec2 cell=fract(q/vec2(.052,.0125));
    if(cell.x<.03||cell.y<.09)c=vec3(.55);
    else if(cell.x>.2&&cell.x<.2+.6*hash12(floor(q/vec2(.052,.0125))+kind)&&abs(cell.y-.5)<.22)c=vec3(.2);
    if(p.y>.88)c=vec3(.07,.30,.17);
  }
  // From further away the lines run together into the tone of the page.
  return mix(r<.34?vec3(.07):r<.68?vec3(.66):vec3(.72),c,resolved(.011,px));
}
void screenSurface(inout Surface s,vec2 p,float kind,vec2 metres,float px){
  s.albedo=vec3(.012);
  s.rough=.16;
  if(kind>0.)s.emit=screenPicture(p,kind,metres,px)*.95;
}
void pictureSurface(inout Surface s,RoomFace f,float key){
  s.rough=.4;
  // The corners of the sheet lie under its frame, see goodsSurface.
  s.ao=max(cavity,.85)/max(cavity,.02);
  if(face.z<.5)return;
  vec2 e=f.half_-abs(f.m);
  float edge_=min(e.x,e.y);
  if(edge_<.018){dent(s,f,(e.x<e.y?vec2(sign(f.m.x),0.):vec2(0.,sign(f.m.y)))*(edge_-.009)*40.);return;}
  s.rough=.12;
  if(edge_<.075){s.albedo=vec3(.74,.72,.67)*(1.-.35*smoothstep(.024,.018,edge_));return;}
  vec2 p=f.m/(f.half_-.075);
  float kind=mod(key,4.),a=key*1.7;
  vec3 c0=stockHue(key*.137)*.55+.05,c1=stockHue(key*.137+.35)*.6+.08,c2=vec3(.72,.66,.55);
  if(kind<1.){
    // Layers of hills in mist.
    vec3 c=mix(c2,c0*1.3,p.y*.5+.5);
    for(int i=0;i<4;i++){
      float h=.35-.32*float(i)+.34*(noise2(vec2(p.x*(1.3+float(i)*.7)+a,float(i)*3.))-.5);
      c=mix(c,mix(c1,vec3(.03,.05,.06),float(i)*.3),inkAA((p.y-h)*.3,.01));
    }
    s.albedo=c;
  }else if(kind<2.){
    // A few large plain shapes.
    vec3 c=c2;
    c=mix(c,c0,inkAA((length(p-vec2(sin(a)*.4,.25))-.52)*.3,.004));
    c=mix(c,c1,inkAA((abs(p.y+.35+.2*sin(p.x*2.+a))-.18)*.3,.004));
    c=mix(c,vec3(.05),inkAA((abs(p.x-cos(a)*.5)-.03)*.3,.003));
    s.albedo=c;
  }else if(kind<3.){
    // Broad brush strokes.
    float stroke=noise2(p*vec2(1.2,6.)+vec2(a,noise2(p*2.+a)*3.));
    s.albedo=mix(mix(c0,c1,stroke),c2,smoothstep(.6,.8,noise2(p*vec2(9.,1.4)+a)));
    dent(s,f,vec2(0.,stroke-.5)*.3);
  }else{
    // A black and white photograph of towers by the water.
    float tower=.1+.6*hash12(vec2(floor(p.x*7.+a),key))*(1.-.5*abs(p.x));
    float lit=mix(.4,step(.6,hash12(floor(p*vec2(34.,26.))+key)),resolved(.01,f.px));
    vec3 c=vec3(.42+.2*p.y);
    c=mix(c,vec3(.05+.16*lit),step(p.y,tower)*step(-.35,p.y));
    s.albedo=p.y<-.35?vec3(.12+.1*noise2(p*vec2(5.,40.))):c;
  }
}
void boardSurface(inout Surface s,RoomFace f,float key){
  s.rough=.5;
  if(abs(face.z)<.5)return;
  vec2 m=f.m,e=f.half_-abs(m);
  float edge_=min(e.x,e.y),px=f.px;
  if(key<16.){
    // Whiteboard: marker lines, boxes and arrows, half wiped away.
    s.rough=.14;
    if(edge_<.02){s.albedo=vec3(.45);s.rough=.3;return;}
    s.albedo=vec3(.80,.81,.80)*(.96+.05*noise2(m*4.+key));
    float ink=0.;
    vec3 pen=mod(key,3.)<1.?vec3(.02,.05,.25):mod(key,3.)<2.?vec3(.3,.02,.02):vec3(.02);
    for(int i=0;i<4;i++){
      vec2 o=(hash22(vec2(i,key))-.5)*f.half_*1.3,b=.06+.10*hash22(vec2(key,i));
      ink=max(ink,inkAA(abs(roundBox(m-o+.004*sin(m.yx*40.),b,.01))-.0022,px));
    }
    float line=floor(m.y/.045),x=m.x+f.half_.x*.8;
    if(x>0.&&x<.5*hash12(vec2(line,key))&&m.y<0.)ink=max(ink,inkAA(abs(fract(m.y/.045)*.045-.02+.007*sin(x*150.+line*9.))-.0018,px));
    s.albedo=mix(s.albedo,pen,ink*.85);
  }else if(key<32.){
    // Cork with sheets of paper under coloured pins.
    if(edge_<.022){s.albedo=vec3(.3,.18,.09);return;}
    s.albedo=base*(1.05+.6*(noise21(floor(m/.0028))-.5)*resolved(.0028,px));
    for(int i=0;i<7;i++){
      vec2 o=(hash22(vec2(i,key)*1.7)-.5)*2.*(f.half_-vec2(.13,.16)),h=hash22(vec2(key,i)*2.3);
      vec2 q=m-o;float a=(h.x-.5)*.25;
      q=vec2(q.x*cos(a)-q.y*sin(a),q.x*sin(a)+q.y*cos(a));
      vec2 b=h.y<.5?vec2(.105,.1485):vec2(.074,.052);
      float d=roundBox(q,b,.001);
      s.albedo=mix(s.albedo,s.albedo*.55,inkAA(d-.006,px+.006)*.7);
      if(d<0.){
        s.albedo=mix(vec3(.76,.75,.7),stockHue(h.x*3.)*.6+.12,step(.72,h.y));
        float row=floor((q.y+b.y)/.011);
        if(abs(q.x)<b.x*.8*(.5+.5*hash12(vec2(row,h.x*50.)))&&fract((q.y+b.y)/.011)<.4&&abs(q.y)<b.y*.8)s.albedo*=mix(1.,.35,resolved(.011,px));
        if(length(q-vec2(0.,b.y-.014))<.006)s.albedo=vec3(.5,.04,.03);
      }
    }
  }else if(key<64.){
    // Directory of the house: a list of names and their storeys.
    s.rough=.2;
    float row=floor((m.y+f.half_.y)/.052),y=fract((m.y+f.half_.y)/.052),x=(m.x+f.half_.x)/(2.*f.half_.x);
    if(edge_>.05&&m.y<f.half_.y-.19){
      float len=.18+.3*hash12(vec2(row,key)),letter=step(.24,hash12(vec2(floor(m.x/.011),row+key)));
      if(abs(y-.5)<.2&&(x>.08&&x<.08+len||x>.84&&x<.9))s.albedo=mix(s.albedo,vec3(.72,.68,.58),mix(.5,letter,resolved(.011,px)));
    }
  }else if(key<80.){
    // The number of the storey, in seven strokes.
    float d=mod(key-64.,10.);
    vec2 q=m/vec2(.045,.07);
    int bits=d<1.?63:d<2.?6:d<3.?91:d<4.?79:d<5.?102:d<6.?109:d<7.?125:d<8.?7:d<9.?127:111;
    float ink=0.;
    vec2 at[7]=vec2[7](vec2(0.,1.),vec2(1.,.5),vec2(1.,-.5),vec2(0.,-1.),vec2(-1.,-.5),vec2(-1.,.5),vec2(0.));
    for(int i=0;i<7;i++)if((bits>>i&1)==1){
      bool flat_=i==0||i==3||i==6;
      ink=max(ink,inkAA(roundBox((q-at[i])*vec2(.045,.07),flat_?vec2(.052,.0085):vec2(.0085,.041),.004),px));
    }
    s.albedo=mix(s.albedo,vec3(.03,.035,.04),ink);
  }else{
    // Extinguisher sign: a white bottle and flame on red.
    float d=min(roundBox(m-vec2(-.02,-.012),vec2(.018,.045),.012),roundBox(m-vec2(-.012,.044),vec2(.02,.006),.003));
    d=min(d,length((m-vec2(.042,-.03))*vec2(1.,.62))-.018);
    s.albedo=mix(s.albedo,vec3(.8),max(inkAA(d,px),inkAA(abs(edge_-.012)-.0016,px)));
  }
}
void cabinetSurface(inout Surface s,RoomFace f,float key){
  vec3 tone=base;
  bool woody=base.r>base.b*1.5;
  if(woody)tone=timber(s,f,base,abs(face.z)>.5?f.m.yx:f.m,f.key);
  else{rolled(s,f,base,.42);tone=s.albedo;}
  s.albedo=tone;
  if(face.z<.5)return;
  // Doors side by side, or from 32 on drawers above each other.
  bool drawers=key>=32.;
  vec2 n_=drawers?vec2(max(1.,key-32.),max(2.,floor(size.y/.2))):vec2(max(1.,key),size.y>1.5?2.:1.),cell=size.xy/n_;
  vec2 q=(fract((f.m+f.half_)/cell)-.5)*cell,i=floor((f.m+f.half_)/cell),e=cell*.5-abs(q);
  float line=max(groove(e.x,.0018,f.px),groove(e.y,.0018,f.px));
  s.albedo*=1.-.88*line;
  dent(s,f,-(e.x<e.y?vec2(sign(q.x),0.):vec2(0.,sign(q.y)))*smoothstep(.006,.002,min(e.x,e.y))*.5*(1.-line)*resolved(.012,f.px)+(hash22(i+f.key*9.)-.5)*.004);
  // Handles: thin bars of steel with their shadow below.
  vec2 at=drawers?vec2(0.,cell.y*.5-.05):vec2((mod(i.x,2.)<1.?1.:-1.)*(cell.x*.5-.045),size.y>1.2?(i.y<1.?cell.y*.32:-cell.y*.32):cell.y*.5-.13);
  vec2 bar=drawers?vec2(min(.07,cell.x*.3),.006):vec2(.006,.065);
  float shade=inkAA(roundBox(q-at+vec2(-.004,.012),bar,.004),f.px+.008);
  s.albedo*=1.-.5*shade;
  float grip=inkAA(roundBox(q-at,bar,.004),f.px);
  s.albedo=mix(s.albedo,vec3(.5,.49,.47),grip);
  s.metal=grip;s.rough=mix(s.rough,.3,grip);
}
void letterBoxes(inout Surface s,RoomFace f){
  s.metal=.85;s.rough=.34+.1*noise2(f.m*vec2(2.,60.));
  if(face.z<.5)return;
  vec2 cell=vec2(.2,.13),q=(fract((f.m+f.half_)/cell)-.5)*cell,e=cell*.5-abs(q),i=floor((f.m+f.half_)/cell);
  float line=max(groove(e.x,.002,f.px),groove(e.y,.002,f.px));
  float slot=inkAA(roundBox(q-vec2(0.,.036),vec2(.062,.005),.002),f.px),plate=inkAA(roundBox(q-vec2(-.03,-.012),vec2(.042,.011),.001),f.px);
  float key_=inkAA(length(q-vec2(.066,-.018))-.007,f.px);
  s.albedo*=(.92+.1*hash12(i+3.))*(1.-.85*max(line,slot));
  s.albedo=mix(s.albedo,vec3(.75,.73,.66),plate);
  s.metal*=1.-plate;
  s.albedo=mix(s.albedo,vec3(.12),key_*.7);
  float name=step(abs(q.y+.012),.0035)*step(abs(q.x+.034),.024*(.5+.5*hash12(i)))*resolved(.012,f.px);
  s.albedo=mix(s.albedo,vec3(.08),name*plate);
  dent(s,f,(hash22(i)-.5)*.012);
}
void steelSurface(inout Surface s,RoomFace f,float kind){
  bool painted=kind==1.||luma(base)<.25;
  s.metal=painted?0.:1.;
  s.rough=painted?.42:.32;
  float brushed=speck(f.m*vec2(1.,.02),.0011,f.px);
  if(!painted){s.albedo=base*(.94+.2*brushed);dent(s,f,vec2(brushed*.10,0.));}
  if(face.z<.5)return;
  if(kind==2.){
    // Fridge: a freezer below, seals and two upright handles.
    float split=f.m.y+f.half_.y-size.y*.36;
    s.albedo*=1.-.9*groove(split,.004,f.px);
    for(int i=0;i<2;i++){
      vec2 at=vec2(-f.half_.x+.05,-f.half_.y+size.y*(i==0?.62:.24)),q=f.m-at;
      s.albedo*=1.-.45*inkAA(roundBox(q+vec2(-.008,.01),vec2(.012,.17),.006),f.px+.01);
      float grip=inkAA(roundBox(q,vec2(.010,.16),.006),f.px);
      s.albedo=mix(s.albedo,vec3(.62),grip);s.metal=max(s.metal,grip);
    }
  }else if(kind==3.){
    // Lift: two leaves that meet in the middle.
    s.albedo*=1.-.93*groove(f.m.x,.003,f.px);
    s.rough=.26;
  }
}
void curtainSurface(inout Surface s,RoomFace f,float key){
  float x=f.m.x+.02*noise2(vec2(f.m.y*1.5,key)),fold=sin(x*52.+key+2.*noise2(vec2(x*6.,key)));
  weave(s,f,base,key);
  s.albedo*=.80+.2*fold*.5+.1;
  dent(s,f,vec2(cos(x*52.+key)*.62,0.)*smoothstep(0.,.4,f.half_.y*2.));
  if(key==3.)s.albedo=mix(s.albedo,vec3(.7),step(abs(f.m.y+f.half_.y-.09),.02));
}
void rugSurface(inout Surface s,RoomFace f,float key){
  vec2 e=f.half_-abs(f.m),p=f.m;
  float edge_=min(e.x,e.y),loops=speck(p,.0046,f.px);
  vec3 pale=mix(base,vec3(.58,.5,.37),.7),dark=base*.32,c=base;
  if(face.y>.5){
    if(mod(key,2.)<1.){
      // Knotted: a medallion, a border and corner figures.
      vec2 cell=(fract(p/.17)-.5)*2.;
      float star=abs(cell.x)+abs(cell.y),field=length(p/f.half_*vec2(1.,1.05));
      c=mix(c,pale,smoothstep(.7,.6,star)*smoothstep(.3,.4,star)*.6*resolved(.1,f.px));
      c=mix(c,dark,inkAA(abs(field-.52)-.035,.01));
      c=mix(c,mix(dark,pale,smoothstep(.5,.4,star)),step(field,.45)*.7);
      c=mix(c,dark,step(edge_,.17));
      c=mix(c,pale,step(abs(edge_-.17),.008)+step(abs(edge_-.045),.006));
      c=mix(c,base*1.4,step(edge_,.15)*step(.06,edge_)*step(.5,fract((p.x+p.y)/.11)));
    }else{
      // Woven in broad bands.
      float band=floor((p.y+f.half_.y)/.13),r=hash12(vec2(band,key));
      c=r<.35?pale:r<.6?dark:base;
      c=mix(c,pale,step(.86,fract((p.y+f.half_.y)/.13))*.6);
    }
  }
  s.albedo=c*(.95+.9*loops);
  s.rough=1.;
  dent(s,f,vec2(loops,speck(p+3.,.0046,f.px))*.5);
}
void exitSurface(inout Surface s,RoomFace f,float key){
  s.rough=.3;
  if(abs(face.z)<.5){s.albedo=vec3(.6);return;}
  vec2 m=f.m*vec2(key<.5?1.:-1.,1.);
  // A running figure, a door and an arrow.
  float d=length(m-vec2(-.045,.055))-.015;
  d=min(d,roundBox(m-vec2(-.05,.008),vec2(.013,.032),.01));
  vec2 q=m-vec2(-.072,-.042);d=min(d,roundBox(vec2(q.x+q.y*.8,q.y),vec2(.008,.032),.006));
  q=m-vec2(-.022,-.040);d=min(d,roundBox(vec2(q.x-q.y*.6,q.y),vec2(.008,.030),.006));
  q=m-vec2(-.022,.014);d=min(d,roundBox(vec2(q.x,q.y+q.x*.5),vec2(.03,.006),.005));
  float door_=max(roundBox(m-vec2(-.15,0.),vec2(.045,.075),.002),-roundBox(m-vec2(-.15,-.01),vec2(.03,.075),.002));
  float arrow=min(roundBox(m-vec2(.12,0.),vec2(.045,.009),.002),max(abs(m.y)-(.045-max(m.x-.13,0.))*.95,.13-m.x));
  float ink=inkAA(min(min(d,door_),arrow),f.px);
  vec3 c=mix(vec3(.01,.30,.10),vec3(.8,.95,.85),ink);
  s.albedo=c*.4;
  s.emit=c*1.1;
}
void foilSurface(inout Surface s,RoomFace f){
  // Milky plastic sheet that lets the window through.
  if(ign(gl_FragCoord.xy,quality>.5?frameIndex:0.)>.62)discard;
  float a=noise2(f.m*vec2(7.,1.6)+f.key*9.),b=noise2(f.m*vec2(19.,6.));
  s.albedo=vec3(.62,.64,.65);
  s.rough=.45;
  dent(s,f,vec2(a-.5,b-.5)*.5);
}
void lampSurface(inout Surface s,RoomFace f,float kind){
  s.albedo=vec3(.7);
  s.rough=.5;
  if(kind>=32.){
    // Out: a sooty diffuser with a crack or two.
    float line=abs(noise2(f.m*7.+f.key*31.)-.5);
    s.albedo=vec3(.30,.29,.27)*(.55+.7*noise2(f.m*11.))*(1.-.7*smoothstep(.03,.0,line));
    return;
  }
  bool shines=kind==0.?face.y<-.5||size.y<.04&&size.z<.1:true;
  if(!shines)return;
  if(kind==0.){
    // A diffuser with small prisms, brighter under the tubes.
    vec2 q=fract(f.m/.012)-.5;
    float prism=1.+.22*(q.x+q.y)*resolved(.012,f.px),tube_=size.z>.2?.82+.18*cos(f.m.y*42.):1.;
    s.emit=base*3.6*prism*tube_;
  }else s.emit=base*7.;
}
// The baked models of furniture-shapes.js.
void modelSurface(inout Surface s,RoomFace f,float key){
  float bit=floor(uv.x);
  bool powered=key<32.;
  key=mod(key,32.);
  // Baked surfaces have no flat faces, so patterns run on their own axes.
  vec3 a=abs(face);
  f.m=a.y>max(a.x,a.z)?local.xz:a.x>a.z?local.zy:local.xy;
  if(bit==B_CLOTH||bit==B_SECOND){
    vec3 tone=bit==B_SECOND?mix(stockHue(key*.37+.1)*.45+.04,base,.25):base;
    weave(s,f,tone,key+bit);
  }else if(bit==B_WOOD)s.albedo=timber(s,f,mix(vec3(.24,.13,.066),vec3(.42,.27,.15),fract(key*.37)),f.m.yx,key*.13);
  else if(bit==B_HARD){
    // 0 laminate, 1 enamel, 2 and 3 doors, others wood by their tone.
    if(base.r>base.b*1.55)s.albedo=timber(s,f,base,key>=2.?f.m.yx:f.m,.3+key*.1);
    else rolled(s,f,base,key==0.?.42:.32);
    if(key==2.&&abs(face.z)>.5){
      // A panelled door.
      vec2 q=vec2(local.x/size.x*.9,local.y);
      vec2 c=q.y>-.12?vec2(0.,.46):vec2(0.,-.60),h=q.y>-.12?vec2(.30,.46):vec2(.30,.32),e=h-abs(q-c);
      float d=min(e.x,e.y);
      dent(s,f,(e.x<e.y?vec2(sign(q.x-c.x),0.):vec2(0.,sign(q.y-c.y)))*grooveSlope(d,.012,.016,f.px)*sign(face.z));
      s.ao=1.-.35*groove(d,.006,f.px);
    }
  }else if(bit==B_CHROME){s.albedo=vec3(.62,.62,.61);s.metal=1.;s.rough=.2;}
  else if(bit==B_DARK){s.albedo=vec3(.022,.023,.025)*(1.+.5*speck(f.m,.0013,f.px));s.rough=.46;}
  else if(bit==B_WHITE){s.albedo=vec3(.76,.755,.73);s.rough=key>7.?.9:.1;if(size.y>.6&&size.x>1.5&&size.z>1.8){weave(s,f,vec3(.74,.73,.70),2.);}}
  else if(bit==B_SHADE){s.albedo=vec3(.7,.6,.45);if(powered)s.emit=vec3(1.,.72,.42)*(2.6+1.2*(local.y/size.y));}
  else if(bit==B_SCREEN)screenSurface(s,vec2((uv.x-B_SCREEN-.02)/.96,uv.y),powered&&key>=8.?mod(key,8.)+1.:0.,vec2(.6,.35),f.px);
  else if(bit==B_KEYS){
    vec2 q=vec2((uv.x-B_KEYS-.02)/.96,uv.y)*vec2(.41,.12),d=abs(fract(q/.019)-.5)*.019;
    s.albedo=mix(vec3(.018),vec3(.05,.052,.055),inkAA(max(d.x,d.y)-.0078,f.px));
    s.rough=.5;
  }else if(bit==B_GARMENT){
    float r=floor(uv.y*17.);
    vec3 tone=mix(base,stockHue(hash12(vec2(r,key)))*.35+.03,step(.45,hash12(vec2(r+3.,key))));
    weave(s,f,tone,r);
  }else if(bit==B_COLOUR){
    // Spines, packets and crockery: 32 colours, others in every room.
    float r=floor(uv.y*32.),h=hash12(vec2(r,key+3.)),g=hash12(vec2(r+7.,key));
    s.albedo=mix(stockHue(h)*.42+.03,vec3(.66,.63,.55)*(.12+.88*h),step(.68,g));
    s.rough=.35+.35*g;
  }else if(bit==B_PAPER){
    // Lines of print with gaps between the words.
    vec2 q=f.m/vec2(.0085,.0095);
    float line=step(.5,fract(q.y))*step(.28,hash12(floor(q)+key));
    s.albedo=vec3(.74,.73,.69)*(1.-.5*line*resolved(.0095,f.px));
    s.rough=.85;
  }else{s.albedo=vec3(.02);if(powered)s.emit=vec3(1.,.5,.2)*.8;}
}
void goodsSurface(inout Surface s,RoomFace f,float kind,float variant);   // room-goods.js
void roomSurface(inout Surface s){
  RoomFace f=roomFace();
  float kind=mod(seed,64.),variant=floor(seed/64.);
  if(uv.x>=64.)goodsSurface(s,f,kind,variant);
  else if(kind==R_WALL)roomWall(s,f);
  else if(kind==R_MODEL||uv.x>=2.)modelSurface(s,f,kind==R_MODEL?variant:0.);
  else if(kind==R_SHELF)shelfSurface(s,f);
  else if(kind==R_CARPET)carpetSurface(s,f,variant);
  else if(kind==R_WOOD)plankSurface(s,f);
  else if(kind==R_TILE)tileSurface(s,f,variant);
  else if(kind==R_STONE)stoneSurface(s,f,variant);
  else if(kind==R_CEILING)hungCeiling(s,f,variant);
  else if(kind==R_LAMP)lampSurface(s,f,variant);
  else if(kind==R_FABRIC)weave(s,f,base,variant);
  else if(kind==R_VENEER)s.albedo=timber(s,f,base,size.x>=max(size.y,size.z)||abs(face.y)>.5&&size.x>size.z?f.m:f.m.yx,f.key);
  else if(kind==R_PLASTIC){
    rolled(s,f,base,variant==0.?.45:.14);
    if(variant==2.&&face.y>.5){
      s.rough=.07;
      vec2 q=abs(f.m)-vec2(.14,.12);
      s.albedo=mix(s.albedo,vec3(.16),inkAA(abs(length(q)-.075)-.0012,f.px));
    }
  }
  else if(kind==R_SCREEN){
    if(face.z<.5||min(f.half_.x-abs(f.m.x),f.half_.y-abs(f.m.y))<.012){s.albedo=vec3(.02);s.rough=.35;}
    else if(variant==48.){s.albedo=vec3(.01);s.rough=.2;s.emit=vec3(1.,.32,.06)*1.6*step(roundBox(f.m,vec2(.012,.03),.003),0.);}
    else screenSurface(s,f.m/size.xy+.5,variant,size.xy,f.px);
  }
  else if(kind==R_PICTURE)pictureSurface(s,f,variant);
  else if(kind==R_BOARD)boardSurface(s,f,variant);
  else if(kind==R_CABINET)cabinetSurface(s,f,variant);
  else if(kind==R_LETTERS)letterBoxes(s,f);
  else if(kind==R_STEEL)steelSurface(s,f,variant);
  else if(kind==R_CURTAIN)curtainSurface(s,f,variant);
  else if(kind==R_RUG)rugSurface(s,f,variant);
  else if(kind==R_EXIT)exitSurface(s,f,variant);
  else if(kind==R_FOIL)foilSurface(s,f);
  else if(kind==R_RAW)rawFloor(s,f);
  else if(kind==R_MIRROR){s.albedo=face.z>.5?vec3(.9):vec3(.4);s.metal=1.;s.rough=face.z>.5?.02:.4;}
  else if(variant==2.){
    // Cardboard with a strip of tape.
    s.albedo=base*(.92+.1*noise2(f.m*vec2(3.,60.)));
    s.albedo=mix(s.albedo,base*1.3,step(abs(f.m.x),.028)*step(abs(face.x),.5));
    s.rough=.9;
  }else rolled(s,f,base,variant==1.?.35:.75);
}
`
