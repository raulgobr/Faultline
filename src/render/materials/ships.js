// Steel of the large ships, four more ways of building for material 5, picked in
// skyline.js. 26 is the plating of a hull, 27 everything painted that stands on it,
// 28 a column of containers in the paints of many lines, 29 one in its own colour.
// A piece of a ship is as large as the ship and sits at its origin, so `local` is
// metres from there: +x the bow, y 0 the water line. Needs cargo.js.
export const shipsGLSL=`
// Clouds in three sizes, softer than one grain.
float shipCloud(vec2 at,float lot){
  return .52*grain3(vec3(at,lot)).x+.30*grain3(vec3(at.yx*2.3+3.7,lot*1.7)).x+.18*grain3(vec3(at*5.1+1.3,lot*2.9)).x;
}
// Rust that starts at a seam or in a scratch and runs down from there. \`often\`
// says how much of the surface it may take, 0 to 1.
float shipRust(vec2 at,float lot,float often,float px){
  float spot=shipCloud(at*vec2(2.1,1.5),lot*61.),run=mix(.5,grain3(vec3(at.x*9.,at.y*.7,lot*37.)).x,resolved(.2,px));
  float fine=mix(.5,shipCloud(at*17.,lot*23.),resolved(.09,px));
  return smoothstep(.66,.80,spot*.62+run*.24+(fine-.5)*.40+often*.24);
}
// Plates between their frames, welds, streaks below the freeing ports, and the
// red of the bottom with what grows at the water line.
void shipPlating(inout Surface s){
  float px=pixelSize(),y=local.y;
  bool side=abs(face.y)<.75,back=face.x<-.8;
  float x=back?local.z:local.x;
  float strake=1.52,row=floor((y+.36)/strake),up=fract((y+.36)/strake),shift=mod(row,2.)*3.3;
  float butt=abs(fract((x+shift)/6.6)-.5)*6.6,plate=floor((x+shift)/6.6),own=mix(.5,hash12(vec2(plate,row*7.+face.z)),resolved(6.,px));
  float cloud=grain3(vec3(vec2(x,y)*vec2(.23,.6),face.z*3.)).x,run=mix(.5,grain3(vec3(x*4.3,y*.30,face.z*9.)).x,resolved(.4,px));
  s.albedo=min(base,vec3(.7))*(.90+.13*own)*(.86+.26*cloud);
  // The sun leaves a chalky bloom on the upper strakes.
  s.albedo=mix(s.albedo,s.albedo*.72+vec3(.060,.062,.064),.55*smoothstep(1.,4.6,y)*smoothstep(.35,.75,cloud));
  s.rough=.36+.22*cloud;
  s.f0=.045;
  if(side){
    // Years of waves have pressed the plates in between the frames.
    float frame=.76,phase=x/frame*6.2832,deep=(.35+1.1*hash12(vec2(floor(x/frame),row)))*sin(3.1416*up);
    vec3 along=normalize(vec3(1.,0.,-face.x/max(abs(face.z),.2)*sign(face.z)));
    relief(s,along*(cos(phase)*.050*deep*resolved(frame,px))+vec3(0.,-cos(3.1416*up)*.030*deep*resolved(1.2,px),0.));
    // Welds stand proud, and dirt collects under the long ones.
    float seam=min(up,1.-up)*strake,bead=max(lineAA(3.3-butt,.012,px),lineAA(seam,.012,px));
    relief(s,vec3(0.,(up<.5?-1.:1.)*.45*lineAA(abs(seam-.014),.009,px),0.));
    s.albedo*=1.-.30*bead;
    s.albedo*=1.-.16*smoothstep(.30,.0,(1.-up)*strake)*run;
  }
  float port=back?9.:abs(fract((x-2.)/4.+.5)-.5)*4.,fall=clamp((3.55-y)/3.,0.,1.);
  float streak=side?smoothstep(.34+.25*fall,.02,port+.22*(run-.5))*smoothstep(-.02,.08,fall)*(1.-fall*.75)*smoothstep(.25,.62,run+.25*own):0.;
  // Under the anchors it is worse.
  streak=max(streak,side&&!back?smoothstep(1.,.2,abs(x-33.4)+.5*(run-.5))*smoothstep(2.5,2.2,y)*(.35+.5*run):0.);
  float rust=max(streak*.8,shipRust(vec2(x,y),.37+face.z*.2,.25+.45*(1.-smoothstep(0.,.30,min(3.3-butt,min(up,1.-up)*strake)))+.25*smoothstep(1.7,.6,y),px)*.85);
  // Black rubber of tugs and fenders along the middle of the side.
  float scuff=side?smoothstep(.62,.80,grain3(vec3(x*.55,y*2.6,5.+face.z)).x)*smoothstep(.8,1.5,y)*smoothstep(3.2,2.3,y):0.;
  s.albedo=mix(s.albedo,vec3(.030),.45*scuff);
  rustOver(s,clamp(rust,0.,.85),vec2(x,y)*.8);
  // Red below the load line, with a white line above it and slime at the water.
  float line=.60,below=1.-smoothstep(line-px*.5,line+px*.5,y);
  vec3 red=vec3(.205,.040,.026)*(.70+.45*cloud+.16*own);
  s.albedo=mix(s.albedo,red,below);
  s.albedo=mix(s.albedo,vec3(.52,.52,.49)*(.7+.4*cloud),side?lineAA(abs(y-line-.05),.045,px)*(1.-.6*smoothstep(.5,.75,run)):0.);
  float wet=1.-smoothstep(-.10,.32,y+.26*(run-.5)+.10*(cloud-.5));
  s.albedo=mix(s.albedo,mix(vec3(.030,.040,.016),vec3(.060,.058,.034),run),wet*.86);
  float salt=smoothstep(.10,.0,abs(y-.40-.12*(cloud-.5)))*(.35+.4*run);
  s.albedo=mix(s.albedo,vec3(.36,.35,.32),.34*salt*(side?1.:0.));
  s.rough=mix(mix(s.rough,.62,below),.28,wet*.8);
}
// Paint over steel: rain runs from edges, feet scuff the decks.
void shipPaint(inout Surface s,float lot){
  float px=pixelSize();
  bool top=face.y>.6;
  vec3 a=abs(face);
  vec2 at=a.y>.6?local.xz:a.x>a.z?local.zy:local.xy;
  float cloud=grain3(vec3(at*vec2(.55,.8),lot*17.+face.x*3.+face.z)).x,run=mix(.5,grain3(vec3(at.x*5.5,at.y*.42,lot*31.+face.z)).x,resolved(.3,px));
  s.albedo=min(base,vec3(.74))*(.87+.20*cloud);
  s.rough=.40+.20*cloud;
  s.f0=.045;
  if(top){
    // Sand in the paint of a deck, worn along the ways, with puddles that dried.
    float grit=grain3(vec3(at*38.,3.)).x,worn=smoothstep(.45,.75,grain3(vec3(at*vec2(.35,.9),9.)).x);
    s.albedo*=(.86+.28*mix(.5,grit,resolved(.03,px)))*(1.-.26*worn);
    s.rough=mix(.82,.5,climate.z*.7);
    float ring=smoothstep(.05,.0,abs(cloud-.52))*.18;
    s.albedo*=1.-ring;
  }else{
    s.albedo*=1.-.17*smoothstep(.50,.85,run);
    float drip=mix(.5,grain3(vec3(at.x*13.,at.y*.62,lot*31.+face.z)).x,resolved(.14,px));
    s.albedo=mix(s.albedo,vec3(.22,.12,.062),.40*smoothstep(.74,.95,drip*.74+cloud*.34));
  }
  rustOver(s,clamp(shipRust(at,lot+.21,.05+(1.-cavity)*.5+(top?.2:0.),px),0.,.8),at*.9);
}
// Containers. The ribs are in the mesh of a close-up: there the texture coordinate
// is above ten. Rails and posts have it above twenty.
void shipStack(inout Surface s,float style,float lot){
  float px=pixelSize(),tiers=max(1.,floor(size.y/2.6+.5)),rise=clamp((local.y/size.y+.5)*tiers,0.,tiers-.001);
  bool top=abs(face.y)>.6,end=abs(face.x)>.7;
  float tier=floor(rise),pick=hash12(vec2(tier*7.+1.,floor(lot*97.))),worn=hash12(vec2(tier*3.+5.,floor(lot*61.)));
  vec3 c=pick<.18?vec3(.24,.055,.035):pick<.36?vec3(.030,.075,.16):pick<.50?vec3(.045,.13,.08):pick<.64?vec3(.27,.28,.28):
    pick<.80?vec3(.42,.19,.035):pick<.90?vec3(.46,.45,.41):vec3(.035,.18,.20);
  if(style>28.5)c=min(base,vec3(.7));
  vec2 at=top?local.xz:vec2(end?local.z:local.x,(fract(rise)-.5)*2.6);
  float dirt=grain3(vec3(at*vec2(.5,.9),lot*33.+tier*5.)).x,run=mix(.5,grain3(vec3(at.x*5.,at.y*.5,lot*47.+tier*3.)).x,resolved(.3,px));
  s.albedo=mix(c,c*.6+vec3(.10),.30*worn*dirt)*(.80+.32*dirt);
  s.rough=.46+.2*dirt;
  s.f0=.045;
  float seam=smoothstep(.55,1.25,abs(at.y))*.8;
  if(uv.x<9.){
    float along=at.x,pitch=top?.42:.28,near=resolved(pitch,px);
    vec2 rim=vec2((top||end?size.z:size.x)*.5-abs(along),1.3-abs(at.y));
    if(!top||face.y>0.){
      float frame=top?0.:max(1.-smoothstep(.12-px,.12+px,rim.x),1.-smoothstep(.10-px,.10+px,rim.y));
      vec2 r=ribs(top?local.x:along,pitch,px)*vec2(1.,1.-frame);
      relief(s,(top||!end?vec3(1.,0.,0.):vec3(0.,0.,1.))*r.y*(top?.22:.62));
      s.albedo*=mix(1.,mix(.86,1.02,r.x),(1.-frame)*near);
      s.albedo*=1.-.55*(top?0.:1.-smoothstep(.015,.015+px,rim.y));
      s.ao*=mix(1.,.76+.24*r.x,(1.-frame)*near);
      if(end&&face.x<0.){
        float bar=min(abs(abs(along)-.30),abs(abs(along)-.86));
        s.albedo=mix(s.albedo,vec3(.36),.7*lineAA(bar,.02,px));
        s.albedo*=1.-.7*lineAA(abs(along),.012,px);
      }
    }
  }else if(uv.x>19.)s.albedo*=.93;
  // Dents of forks and of other boxes.
  float dent=grain3(vec3(at*1.4,lot*77.+tier)).x;
  if(!top)relief(s,vec3(0.,(dent-.5)*.10,0.));
  s.albedo*=1.-.22*smoothstep(.5,.85,run)*(top?.4:1.);
  float rust=shipRust(at+vec2(tier*3.7,0.),fract(lot*7.+tier*.37),seam*.55+(1.-cavity)*.5+.45*worn*worn,px);
  if(top)rust=max(rust,.45*smoothstep(.55,.8,dirt));
  rustOver(s,clamp(rust*(.6+.6*worn),0.,.9),at*.8);
}
void shipSurface(inout Surface s,float style,float lot){
  if(style<26.5)shipPlating(s);
  else if(style<27.5)shipPaint(s,lot);
  else shipStack(s,style,lot);
}
`
