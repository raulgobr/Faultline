// Shelves with their contents, drawn into the front of one box. The eye looks
// past the front edge: boards, things of different height and the back of the
// case lie at their own depth and move against each other.
export const roomShelvesGLSL=`
// Printed colours: mostly reds, ochres and blues, seldom a pure tone.
vec3 stockHue(float h){
  vec3 c=.5+.5*cos(6.2831*(h+vec3(0.,.33,.67)));
  c=mix(vec3(luma(c)),c,.35+.4*fract(h*7.3));
  return c*c*vec3(1.05,.86,.72);
}
// The outline and colour of one thing. at.x runs from -1 to 1 across it, at.y
// from 0 to 1 up to its full height. Alpha is 1 inside.
vec4 stockItem(float stock,vec2 at,vec4 r,float product,vec2 metres,float px,out float round_){
  round_=0.;
  vec3 c;
  float a=1.,x=abs(at.x);
  if(stock==K_BOOKS){
    c=mix(stockHue(product*1.7+.05)*.32+.03,vec3(.07,.06,.05),step(.72,r.z));
    c=mix(c,vec3(.62,.57,.46),step(.86,r.x));
    float band=step(abs(at.y-.82),.025)+step(abs(at.y-.16),.02),title=step(x,.45)*step(abs(at.y-.52),.2)*step(.35,fract(at.y*17.+r.y));
    c=mix(c,vec3(.75,.62,.32)*(.4+.6*step(.4,r.y)),min(1.,band+title*.75*resolved(.012,px)));
    round_=at.x*.55;
  }else if(stock==K_FILES){
    c=r.x<.4?vec3(.03,.035,.04):r.x<.62?vec3(.05,.12,.22):r.x<.8?vec3(.42,.41,.38):vec3(.32,.05,.04);
    c=mix(c,vec3(.72,.7,.64),step(x,.62)*step(abs(at.y-.66),.15));
    c=mix(c,vec3(.02),step(length(vec2(at.x*.0375,(at.y-.2)*.31)),.012));
    round_=at.x*.25;
  }else if(stock==K_GROCERY||stock==K_CHILLED){
    float can=step(product,.36);
    c=stockHue(product*2.9+.1);
    c=mix(c*.75+.04,vec3(.66,.63,.55),step(.78,fract(product*7.3)));
    vec3 other=stockHue(product*5.1+.4);
    float label=step(abs(at.y-.52),.24),oval=step(length(vec2(at.x*1.3,(at.y-.55)*2.8)),.75);
    c=mix(c,mix(vec3(.75,.73,.66),other*.8,step(.5,fract(product*13.))),mix(label,oval,step(.5,fract(product*3.7))));
    c=mix(c,vec3(.05),step(x,.6)*step(abs(at.y-.56),.035)*.8);
    if(can>.5){round_=at.x*1.1;c=mix(c,vec3(.5),step(.93,at.y)+step(at.y,.05));a=step(x,.93);}
    else a=step(x,.95);
    if(stock==K_CHILLED){a=step(x,at.y>.72?.36:.86);round_=at.x*1.2;}
  }else if(stock==K_BOTTLES){
    float neck=smoothstep(.56,.70,at.y),edge_=mix(.86,.27,neck);
    a=step(x,edge_);
    c=product<.34?vec3(.03,.09,.03):product<.68?vec3(.34,.13,.02):vec3(.42,.42,.36);
    c*=1.+1.1*smoothstep(.55,.9,1.-x/edge_);
    c=mix(c,mix(vec3(.7,.64,.5),stockHue(r.x)*.5,step(.6,r.y)),step(x,edge_*.96)*step(abs(at.y-.3),.13));
    c=mix(c,vec3(.3,.22,.06),step(.93,at.y));
    round_=at.x/edge_*1.2;
  }else if(stock==K_FOLDED){
    float fold=fract(at.y*metres.y/.034),n=floor(at.y*metres.y/.034);
    c=mix(vec3(.5,.46,.39),stockHue(product)*.3+.03,step(.4,fract(product*9.7+n*.31)));
    c*=.62+.38*smoothstep(0.,.35,fold)*smoothstep(1.,.75,fold);
    a=step(x,.93-.05*hash12(vec2(n,product)));
    round_=at.x*.3;
  }else if(stock==K_RECORDS){
    c=stockHue(r.x)*.5+.02;
    vec2 q=vec2(at.x,at.y*2.-1.);
    c=mix(c,stockHue(r.x+.45)*.6+.04,step(length(q-(r.yz-.5)),.3+.5*r.w));
    c=mix(c,vec3(.72,.68,.6),step(abs(q.y-.8),.07)*step(abs(q.x),.7));
    a=step(x,.965);
  }else if(stock==K_BREAD){
    vec2 q=vec2(at.x*1.06,at.y*1.12-.05);
    float top=length(vec2(q.x,max(q.y-.35,0.)*1.7));
    a=step(top,1.);
    c=mix(vec3(.46,.21,.06),vec3(.72,.48,.2),smoothstep(.3,1.,top)*.7+.3*r.x);
    c=mix(c,vec3(.78,.62,.38),step(.55,abs(sin(at.x*6.+at.y*3.+r.y*5.)))*.35*step(.4,at.y));
    round_=at.x*.9;
  }else if(stock==K_BOXES){
    c=vec3(.42,.27,.14)*(.8+.4*r.x);
    c=mix(c,vec3(.52,.40,.25),step(x,.1)*.8);
    c=mix(c,vec3(.7),step(abs(at.x-.5),.24)*step(abs(at.y-.62),.12));
    a=step(x,.97);
  }else{
    // A few vases, bowls and small plants with air between them.
    float belly=.45+.42*sin(clamp(at.y*1.15,0.,1.)*3.1)*(.6+.4*r.y);
    a=step(x,belly)*step(product,.62);
    c=mix(vec3(.62,.58,.5),stockHue(product*3.)*.35+.05,step(.45,r.z));
    if(r.w>.66){c=vec3(.06,.14,.04)*(.6+.9*noise21(floor(at*vec2(9.,12.))+r.x));a=step(x,.5+.45*noise21(floor(vec2(at.y*9.,r.x*9.))));}
    round_=at.x/max(belly,.1)*.9;
  }
  return vec4(c,a);
}
// Pitch of the boards, width of one thing, share of the height it fills.
vec4 stockSize(float stock){
  if(stock==K_BOOKS)return vec4(.33,.035,.62,.94);
  if(stock==K_FILES)return vec4(.40,.078,.82,.84);
  if(stock==K_GROCERY)return vec4(.36,.115,.5,.88);
  if(stock==K_CHILLED)return vec4(.33,.085,.72,.86);
  if(stock==K_BOTTLES)return vec4(.40,.092,.7,.9);
  if(stock==K_FOLDED)return vec4(.39,.29,.35,.8);
  if(stock==K_RECORDS)return vec4(.36,.32,.9,.92);
  if(stock==K_BREAD)return vec4(.30,.19,.45,.62);
  if(stock==K_BOXES)return vec4(.50,.40,.55,.9);
  return vec4(.42,.24,.4,.85);
}
void shelfSurface(inout Surface s,RoomFace f){
  float stock=mod(floor(seed/64.),16.),key=floor(seed/1024.)+floor(size.x*31.)*.13;
  vec3 wood=timber(s,f,base,f.m.yx,f.key);
  s.albedo=wood;
  if(face.z<.5)return;
  vec4 kind=stockSize(stock);
  float edge_=.024,H=size.y-edge_,boards=max(1.,floor(H/kind.x)),c=H/boards,deep=size.z-.02;
  vec2 m=f.m;
  float up=m.y+size.y*.5,row=min(floor(up/c),boards-1.),y=up-row*c;
  if(f.half_.x-abs(m.x)<edge_||y<edge_||up>size.y-edge_){
    // The front edge of a board or a side.
    s.albedo*=.95;
    return;
  }
  vec3 look_=inPart(-V);
  vec2 slide=look_.xy/max(-look_.z,.12);
  float px=f.px*1.4;
  // Where the ray leaves the opening between two boards and the sides.
  float tFloor=slide.y<0.?(edge_-y)/slide.y:9.,tTop=slide.y>0.?(c-y)/slide.y:9.;
  float side=f.half_.x-edge_,tSide=slide.x>0.?(side-m.x)/slide.x:slide.x<0.?(-side-m.x)/slide.x:9.;
  float wall=min(min(tFloor,tTop),tSide);
  // Things stand a little behind the edge, each row in its own order.
  float t=.035,item=0.;
  vec3 tone=wood*.5;
  float round_=0.,depth=min(wall,deep);
  if(wall>t){
    vec2 q=m+slide*t;
    float qy=y+slide.y*t-edge_,x=q.x+side+key*3.1;
    float cell=floor(x/kind.y),in_=fract(x/kind.y);
    if(stock==K_BOOKS){
      // Two books of uneven width share a cell.
      float cut=.34+.32*hash12(vec2(cell,row+key));
      float second=step(cut,in_);
      in_=mix(in_/cut,(in_-cut)/(1.-cut),second);
      cell=cell*2.+second;
    }
    vec4 r=vec4(hash22(vec2(cell,row*7.+key)),hash22(vec2(cell+31.,row*3.+key)));
    float group=stock==K_GROCERY?3.:stock==K_CHILLED||stock==K_BOTTLES?2.:1.,product=hash12(vec2(floor(cell/group)+key*3.,row+17.));
    float tall=(c-edge_-.03)*mix(kind.z,kind.w,group>1.?product:r.y);
    float gap=stock==K_BOOKS?.07:stock==K_BREAD||stock==K_BOXES?.16:.05;
    if(hash12(vec2(floor(cell/group),row+key*5.))>gap&&qy<tall&&qy>0.){
      vec4 thing=stockItem(stock,vec2(in_*2.-1.,qy/tall),r,product,vec2(kind.y,tall),px,round_);
      if(thing.a>.5){
        item=1.;depth=t;
        tone=thing.rgb*(.72+.28*smoothstep(0.,.05,qy));
        // Gaps between neighbours are dark.
        tone*=mix(1.,smoothstep(0.,.16,min(in_,1.-in_)),.7*resolved(kind.y*.5,px));
        // Far away the row is one tone.
        tone=mix(wood*.6,tone,.25+.75*resolved(kind.y*2.,px));
      }
    }
  }
  if(item<.5){
    tone=wall>=deep?wood*.42:wall==tFloor?wood*.8:wall==tTop?wood*.35:wood*.55;
    // Shadows of the things on the board and the back.
    tone*=.65;
  }
  // Less light gets in under the board above.
  float open=clamp((c-(y+slide.y*depth))/c,0.,1.);
  tone*=mix(.45,1.,smoothstep(0.,.55,open))*mix(1.,.42,clamp(depth/deep,0.,1.));
  s.albedo=tone;
  s.ao=mix(1.,.55,clamp(depth/deep,0.,1.));
  s.rough=item>.5?.5:.7;
  if(item>.5&&round_!=0.)dent(s,f,vec2(-round_,0.));
  if(stock==K_BOTTLES){s.rough=item>.5?.16:.5;s.emit=tone*(item>.5?.35:.9)*vec3(1.,.72,.4);}
  if(stock==K_CHILLED){
    // A glass door with a lit case behind it.
    s.emit=tone*vec3(.86,.95,1.)*1.1+vec3(.02,.025,.03);
    s.albedo=tone*.3;
    float leaf=abs(fract((m.x+f.half_.x)/.61)-.5)*.61;
    if(leaf>.285){s.albedo=vec3(.03);s.emit=vec3(0.);}
    s.normal=N;s.rough=.07;
  }
}
`
