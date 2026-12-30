// Metalwork of the city: frames, posts, rails, louvres, grates, signs,
// lamps and the carved crowns of the oldest towers. Needs finish.js and
// vehicles.js.
export const metalsGLSL=`
// Bends the normal over the sharp edges of a box, as a rolled or welded
// profile does. Without it every rail looks cut from paper.
void bevelled(inout Surface s,float radius,float px){
  vec3 a=abs(face);
  if(max(a.x,max(a.y,a.z))<.999)return;
  vec3 rim=clamp(1.-(size*.5-abs(local))/radius,0.,1.)*(1.-a);
  s.normal=normalize(s.normal+turned(rim*rim*sign(local))*.75*resolved(radius*3.,px));
}
void rustOver(inout Surface s,float amount,vec2 st){
  vec3 iron=photo(RUST,st)/max(pbrMean[RUST].rgb,vec3(.02));
  vec3 c=mix(vec3(.15,.062,.03),vec3(.27,.115,.045),grain3(vec3(st*7.,3.)).x)*clamp(iron,.4,2.);
  coat(s,c,.86,amount);
  if(amount>.5)s.metal=0.;
}
void louverSurface(inout Surface s,float px){
  vec3 up=turned(vec3(0.,0.,1.));
  bool lies=size.z<.07&&abs(up.y)>.9,sheet=abs(face.y)>.6;
  s.rough=.46;
  s.f0=.05;
  if(lies&&base.r>base.b*3.){
    // Warning tiles at a crossing: rows of flat domes.
    vec2 q=(fract(local.xy/.062)-.5)*.062;
    float r=length(q),near=resolved(.062,px),dome=1.-smoothstep(.011,.0155,r);
    relief(s,vec3(q/max(r,1e-4),0.)*-.9*smoothstep(.008,.0115,r)*(1.-smoothstep(.0135,.017,r))*near);
    s.albedo*=mix(.9,mix(.78,1.06,dome),near)*(.8+.35*grain3(local*vec3(6.,6.,1.)).x);
    s.rough=.7-.18*dome*near;
    return;
  }
  if(sheet){bevelled(s,.012,px);return;}
  vec2 span=abs(face.x)>.5?size.zy:size.xy,at=abs(face.x)>.5?local.zy:local.xy;
  vec2 rim=span*.5-abs(at);
  float border=lies||span.y<.3?0.:1.-smoothstep(.030-px*.5,.034+px*.5,min(rim.x,rim.y));
  float period=lies?.05:span.y<.45?.024:span.y<1.2?.055:.11;
  float t=fract(local.y/period),near=resolved(period,px)*(1.-border);
  // Blades lean out at the bottom, so the upper gap stays in shade.
  float gap=smoothstep(.68,.76,t)*(1.-smoothstep(.92,1.,t));
  relief(s,vec3(0.,lies?0.:-.55,0.)*(1.-gap)*near);
  float shade=mix(1.,.34,gap)*mix(.66,1.,smoothstep(.0,.3,t))*mix(1.,.86,smoothstep(.4,.68,t));
  s.albedo*=mix(mix(.76,1.,border),shade,near);
  s.ao*=mix(mix(.8,1.,border),mix(1.,.36,gap),near);
  if(border>.5)bevelled(s,.01,px);
  // Rain leaves grey runs below the frame.
  s.albedo*=1.-.22*smoothstep(.45,.8,grain3(vec3(at.x*13.,at.y*.9,2.)).x);
}
void ventSurface(inout Surface s,float px){
  s.rough=.62;
  s.f0=.09;
  s.albedo=max(base,vec3(.03))*(.75+.5*grain3(local*vec3(17.,9.,17.)).x);
  if(abs(face.y)<.6)return;
  float r=length(local.xz),outer=size.x*.5,angle=atan(local.x,local.z);
  if(size.y>.08){
    // Roof fan: wire guard over blades that turn in the dark.
    float on=step(.3,hash13(floor(w-turned(local))));
    float turnedBy=angle+on*time*7.,blade=fract(turnedBy*5./6.2831853+r*.35);
    float wire=max(lineAA(abs(fract(r/.055)-.5)*.055,.0024,px),lineAA(abs(fract(angle*6./6.2831853)-.5)/6.*6.28*r,.006,px));
    float hood=smoothstep(outer-.13,outer-.10,r);
    vec3 inside=base*mix(.18,.75,smoothstep(.1,.8,blade)*(1.-smoothstep(.8,.86,blade)));
    s.albedo=mix(mix(inside,vec3(.32),wire),vec3(.36),hood);
    s.ao=mix(mix(.3,1.,wire),1.,hood);
    s.rough=mix(.6,.42,max(wire,hood));
    if(hood>0.&&hood<1.)relief(s,vec3(local.x,0.,local.z)/max(r,.01)*.5);
  }else if(size.x>1.2){
    // Cast tree grate: slots around the trunk, eight ribs across.
    float slot=abs(fract(r/.074)-.5)*.074,rib=abs(fract(angle*8./6.2831853)-.5)*.785*r;
    float open=lineAA(slot,.013,px)*(1.-lineAA(.3927*r-rib,.02,px))*step(.27,r)*step(max(abs(local.x),abs(local.z)),outer-.07);
    open=mix(.3*step(.27,r),open,resolved(.074,px));
    float pit=1.-smoothstep(.255,.275,r);
    s.albedo*=mix(1.,.12,open);
    s.ao*=mix(1.,.22,open);
    s.albedo=mix(s.albedo,vec3(.045,.032,.022)*(.6+.8*grain3(local*47.).x),pit);
    s.rough=mix(s.rough,.95,pit);
    rustOver(s,smoothstep(.55,.8,grain3(local*vec3(5.,1.,5.)).x)*.5*(1.-pit)*(1.-open),w.xz);
  }else{
    // Street cover: worn studs between two rings, dirt in the recesses.
    vec2 q=abs(fract(local.xz/.047)-.5)*.047;
    float stud=1.-smoothstep(.0135,.0165,max(q.x,q.y)),ring=1.-smoothstep(.012,.015,abs(r-outer*.83));
    float raised=mix(.5,max(r<outer*.76?stud:0.,max(ring,step(outer*.93,r))),resolved(.047,px));
    s.albedo=mix(vec3(.035,.03,.025),vec3(.085,.083,.08),raised);
    s.f0=mix(.04,.2,raised);
    s.rough=mix(.9,.4,raised);
    s.ao*=mix(.55,1.,raised);
  }
}
// Colour decides what a part is made of: grey without a colour cast is bare metal,
// brown is rust, everything else carries paint.
void metalSurface(inout Surface s){
  float px=pixelSize();
  if(id==19.){louverSurface(s,px);dustOver(s,.5);return;}
  if(id==22.){ventSurface(s,px);dustOver(s,.5);return;}
  float top=max(base.r,max(base.g,base.b)),low=min(base.r,min(base.g,base.b));
  float warmth=base.r/max(base.b,.001),earth=base.r/max(base.g,.001);
  float longest=max(size.x,max(size.y,size.z)),slim=min(size.x,min(size.y,size.z));
  bool onCar=mover>.5&&longest<2.6&&device<.5;
  bool bare=low>(onCar?.09:.2)&&low>top*.79&&warmth<1.09;
  bool rusted=top<.21&&warmth>1.7&&earth>1.4&&earth<3.3&&(earth>1.52||top<.11);
  vec3 cell=onCar||device>.5||mover>.5?local:w;
  vec4 cloud=grain3(cell*vec3(3.1,2.3,3.1)+size*7.);
  if(rusted){
    rustOver(s,1.,local.xy+local.z);
    vec4 scale=grain3(local*vec3(34.,21.,34.));
    relief(s,scale.yzw*.16*resolved(.03,px));
    s.albedo*=.55+.8*scale.x;
    s.f0=.04;
  }else if(bare){
    s.metal=1.;
    float bright=smoothstep(.3,.62,low);
    s.albedo=base/top*mix(.58,.74,bright);
    if(onCar||device>.5){
      // Trim and wheels: machined alloy, chrome when authored almost white.
      // Brake dust greys the inner parts and the lower half of the car.
      float grime=(smoothstep(.75,.15,w.y)*.4+.12)*(1.-.6*climate.z)*step(device,.5);
      s.albedo*=mix(vec3(1.),vec3(.62,.58,.54),grime*(.6+.8*cloud.x));
      s.rough=mix(.3,.09,bright)+.16*grime;
      relief(s,grain3(local*vec3(23.,19.,23.)).yzw*.01);
    }else{
      // Galvanised sheet: crystals a few centimetres across.
      vec4 crystal=grain3(cell*41.);
      float flake=hash13(floor(cell*37.+crystal.xyz*.9)),near=resolved(.027,px);
      s.rough=.40+.13*cloud.x+(flake-.5)*.13*near;
      s.albedo*=.84+.12*cloud.x+(flake-.5)*.12*near;
      bevelled(s,clamp(slim*.09,.003,.012),px);
    }
  }else{
    // Two coats of paint over steel, or a coated panel on large trim.
    bool dark=top<.13;
    s.albedo=min(base,vec3(.78))*(.88+.2*cloud.x);
    s.rough=(dark?.40:.46)+.13*(cloud.x-.4);
    s.f0=.05;
    if(slim>.2&&longest>2.&&mover<.5){
      vec3 t=abs(face.x)>.5?vec3(0.,0.,1.):vec3(1.,0.,0.),b=abs(face.y)>.5?vec3(0.,0.,1.):vec3(0.,1.,0.);
      float rough=s.rough;
      pbr(s,METAL_PANEL,plane*.4,t,b,.45);
      s.rough=mix(rough,s.rough,.4);
    }
    // Soot runs down from ledges. Chips and joints let rust through.
    float run=grain3(vec3(cell.x*7.,cell.y*.45,cell.z*7.)).x;
    s.albedo*=1.-.3*smoothstep(.5,.85,run)*(1.-abs(face.y));
    if(!onCar&&slim<.33&&top<.25){
      // Small chips gather where water stands, and at the foot of a post
      // that is still upright.
      float foot=smoothstep(.45,.0,w.y)*step(.8,abs(turned(vec3(0.,1.,0.)).y))*.6;
      float wet=smoothstep(.66,.9,grain3(cell*vec3(2.3,1.3,2.3)+31.).x)+foot;
      float flake=.62*grain3(cell*vec3(47.,31.,47.)).x+.38*grain3(cell*vec3(131.,97.,131.)).x;
      float chip=mix(.13,smoothstep(.55,.63,flake),resolved(.02,px));
      rustOver(s,clamp(wet*chip,0.,.9),cell.xy*.9+cell.z*.7);
    }
    vec4 brushMarks=grain3(cell*vec3(70.,31.,70.));
    relief(s,brushMarks.yzw*.02*resolved(.016,px));
    bevelled(s,clamp(slim*.08,.0025,.012),px);
  }
  dustOver(s,cloud.x);
}

void signSurface(inout Surface s){
  if(id==30.){
    // Stone crown: tall slots of glass between fluted piers.
    vec2 cell=plane/vec2(1.38,3.54),bay=fract(cell),aa=max(fwidth(cell),vec2(1e-4));
    vec3 along=abs(face.z)>.5?vec3(1.,0.,0.):vec3(0.,0.,1.);
    pbr(s,LIMESTONE,plane*.33,along,vec3(0.,1.,0.),.8);
    s.rough=max(s.rough,.7);
    if(abs(face.y)>.5)return;
    vec2 gap=min(bay,1.-bay);
    float pane=smoothstep(.215-aa.x,.215+aa.x,gap.x)*smoothstep(.1-aa.y,.1+aa.y,gap.y);
    float near=1.-smoothstep(.1,.3,aa.x);
    float flute=sin((bay.x<.5?bay.x:1.-bay.x)*29.*3.14159);
    bump(s,vec2(flute*.3*near*(1.-pane)*step(gap.x,.17),0.),along,vec3(0.,1.,0.));
    s.ao*=1.-.55*near*(1.-pane)*smoothstep(.09,.0,.215-gap.x)*step(.1,gap.y);
    s.albedo*=1.-.35*smoothstep(.3,.0,bay.y)*near*(1.-pane);
    s.albedo=mix(s.albedo,vec3(.018,.022,.025),pane);
    s.rough=mix(s.rough,.07,pane);
    s.f0=mix(.04,.08,pane);
    float lit=step(.62,hash12(floor(cell)+floor(w.xz*.03)));
    s.emit=vec3(1.,.66,.33)*lit*pane*(.08+2.2*climate.x);
    return;
  }
  // Letters are cut from a coverage mask. The camera shifts by a fraction of
  // a pixel every frame, which smooths the edges. Letters smaller than the
  // pixels keep their average coverage through noise.
  if(face.z<.95)discard;
  float rows=float(textureSize(labels,0).y)/32.,px=pixelSize();
  vec2 st=vec2(uv.x,(uv.y+seed)/rows),g=vec2(dFdx(st.x),dFdy(st.x))*float(textureSize(labels,0).x);
  float ink=texture(labels,st).r,texels=max(length(g),length(vec2(dFdx(st.y),dFdy(st.y)))*rows*32.);
  float edge=clamp((ink-.42)/clamp(texels*.42,.10,1.)+.5,0.,1.);
  if(edge<=mix(.5,ign(gl_FragCoord.xy,frameIndex),step(.5,quality)*smoothstep(1.2,2.6,texels)))discard;
  s.rough=.45;
  s.f0=.05;
  if(device>.5){
    // Engraved and filled with paint.
    s.albedo=mix(base,vec3(.62,.6,.55),base.r<.1?.0:.6);
    s.rough=.55;
    return;
  }
  float bright=luma(base);
  bool shop=(seed<11.5||seed>59.5)&&bright>.3;
  if(shop){
    // Acrylic channel letters, lit from inside once the light fades.
    float dusk=max(climate.x,climate.y*.45),tube=.8+.35*smoothstep(.0,.5,min(uv.y,1.-uv.y));
    s.albedo=min(base,vec3(.8));
    s.emit=base/max(max(base.r,base.g),.01)*tube*mix(.9,7.5,dusk);
    s.rough=.3;
  }else if(bright>.5){
    // Reflective film of street signs.
    s.albedo=vec3(.72,.74,.73);
    s.rough=.38;
    s.f0=.09;
  }
  dustOver(s,.5);
}

void glowSurface(inout Surface s){
  float px=pixelSize(),dusk=max(climate.x,climate.y*.55);
  s.rough=.2;
  s.f0=.045;
  if(device>.5){s.albedo=base*.2;s.emit=base*5.;return;}
  if(seed>=60.){
    // Traffic light: diodes behind a clear lens.
    float r=length(local.xz)/.129;
    vec2 q=abs(fract(local.xz/.0125)-.5);
    float diode=mix(.5,1.-smoothstep(.22,.42,length(q)),resolved(.0125,px));
    s.albedo=base*.08;
    s.emit=base*mix(5.,9.,diode)*(1.-.85*smoothstep(.84,1.,r))*mix(1.,1.35,1.-r);
    s.rough=.12;
    return;
  }
  if(w.y>14.&&base.r>.9&&base.g<.12){
    // Beacons on masts swell and fade.
    s.albedo=base*.3;
    s.emit=base*mix(1.2,17.,pow(.5+.5*sin(time*2.1+w.x),6.));
    return;
  }
  float longest=max(size.x,max(size.y,size.z));
  if(w.y<9.&&mover>.5&&longest<1.02&&!(longest>.95&&size.y<.09)&&vehicleLamp(s))return;
  // Diffusers of street lamps, shop fronts and canopies. Lamps outside are
  // off by day and show their pale cover.
  bool street=size.y<.12&&w.y>5.,taxi=mover>.5&&w.y<3.&&base.b<.1;
  float face1=street?step(face.y,-.5):1.;
  float power=street?mix(.0,24.,smoothstep(.2,.9,dusk)):taxi?mix(.7,4.5,dusk):mix(2.6,9.,dusk);
  vec2 inset=min(uv,1.-uv);
  float middle=mix(.7,1.,smoothstep(0.,.25,min(inset.x,inset.y)));
  float bead=1.;
  if(street){
    vec2 q=abs(fract(local.xz/.06)-.5);
    bead=mix(1.,.35+1.9*(1.-smoothstep(.12,.34,length(q))),resolved(.06,px));
  }
  s.albedo=mix(base,vec3(.7),.35)*.8;
  s.emit=base*power*middle*bead*face1;
}
`
