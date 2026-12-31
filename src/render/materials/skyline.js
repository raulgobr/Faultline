import {KIND} from '../glsl.js'

// The far shore, material 5. One instance per building mass. The integer
// part of the seed picks a way of building, the fraction gives each lot its
// own bays, floors, blinds and lamps. Openings are integrated over the whole
// pixel, so a facade keeps its brightness from one window down to a haze.
//
//   0 glass curtain wall      1 ribbon windows     2 limestone piers
//   3 punched brick           4 balcony flats      5 dark bronze grid
//   6 blank wall or steel     7 copper roof        8 ground     9 containers
//  10 deckhouse of a boat   11 burnt steel     12 containers on a deck
//  13 one container         14 corrugated sheet       15 welded steel, all in cargo.js
//  26 to 29 plating, paint and containers of the large ships, in ships.js
export const skylineGLSL=`
// Share of the pixel inside the opening lo..hi of a grid with period one.
vec2 openShare(vec2 x,vec2 px,vec2 lo,vec2 hi){
  vec2 a=x-.5*px,b=x+.5*px,wide=hi-lo;
  vec2 ia=floor(a)*wide+clamp(fract(a)-lo,vec2(0.),wide),ib=floor(b)*wide+clamp(fract(b)-lo,vec2(0.),wide);
  return mix(clamp((ib-ia)/px,0.,1.),wide,smoothstep(.8,1.8,px));
}
float bandShare(float x,float px,float lo,float hi){return openShare(vec2(x),vec2(px),vec2(lo),vec2(hi)).x;}

// How much sky a wall sees over the roofs across the street. The alpha of the
// tint holds the height of those roofs, negative on the open waterfront.
float skyShare(){
  float roofs=abs(tint.a);
  if(roofs<2.||roofs>900.||tint.a<0.&&dot(N.xz,w.xz)<0.)return 1.;
  float below=max(0.,roofs-w.y);
  return mix(1.,.24,below/(below+15.));
}
void farRoof(inout Surface s,float lot){
  vec2 rim=min(uv,1.-uv)*size.xz;
  float edge=min(rim.x,rim.y),px=max(fwidth(edge),.02);
  vec2 sheet=local.xz/vec2(5.5,3.7)+lot*9.;
  float patchwork=hash12(floor(sheet)+lot*31.),stain=noise2(local.xz*.17+lot*50.);
  float kind=hash12(vec2(lot*91.,3.));
  vec3 deck=kind<.45?vec3(.085,.082,.078):kind<.75?vec3(.23,.215,.19):vec3(.42,.42,.40);
  s.albedo=deck*(.72+.3*patchwork+.45*stain);
  s.albedo*=1.-.45*(1.-smoothstep(.5,1.6+px,edge));
  s.albedo=mix(s.albedo,vec3(.34,.33,.31),1.-smoothstep(.42,.42+px,edge));
  s.rough=mix(.9,.35,climate.z*smoothstep(.45,.65,stain));
  s.ao=(.6+.4*smoothstep(0.,3.,edge))*mix(1.,skyShare(),.5);
}

// Streets, pavements with a lane of parked cars, and squares.
void farGround(inout Surface s,float lot){
  float stain=noise2(w.xz*.13),fine=noise2(w.xz*1.7);
  s.rough=mix(.9,.4,climate.z*smoothstep(.4,.7,stain));
  if(lot<.3){s.albedo=mix(vec3(.030,.048,.014),vec3(.075,.088,.030),stain*.7+fine*.3);return;}
  vec3 road=vec3(.052,.053,.055)*(.8+.4*stain);
  if(lot>.7){s.albedo=road;return;}
  vec2 rim=size.xz*.5-abs(local.xz);
  float edge=min(rim.x,rim.y),along=rim.x<rim.y?local.z:local.x,px=max(fwidth(edge),.02);
  s.albedo=base*(.62+.3*stain+.16*fine);
  float lane=1.-smoothstep(2.3-px,2.3+px,edge);
  s.albedo=mix(s.albedo,road,lane);
  float slot=floor(along/5.7),car=hash12(vec2(slot,lot*77.+rim.x)*vec2(1.,0.)+floor(w.xz/40.));
  float body=openShare(vec2(along/5.7,edge/2.3),vec2(max(fwidth(along)/5.7,.004),px/2.3),vec2(.12,.12),vec2(.88,.86)).x*
    bandShare(clamp(edge/2.3,0.,.99),px/2.3,.12,.88)*step(.34,car);
  vec3 paint=car<.55?vec3(.035):car<.72?vec3(.30,.31,.32):car<.84?vec3(.62):car<.92?vec3(.05,.09,.18):vec3(.28,.04,.03);
  s.albedo=mix(s.albedo,paint,body*lane);
  s.rough=mix(s.rough,.35,body*lane);
}
// Stacked containers: one box covers a whole stack.
void farCargo(inout Surface s,float lot){
  bool top=abs(face.y)>.5,end=abs(face.x)>.5;
  vec2 st=top?local.xz/vec2(12.2,2.44):vec2(end?local.z/2.44:local.x/12.2,(local.y+size.y*.5)/2.6);
  vec2 px=max(fwidth(st),vec2(.002)),cell=floor(st+(top?vec2(.5,0.):vec2(end?0.:.5,0.)));
  st+=top?vec2(.5,0.):vec2(end?0.:.5,0.);
  float pick=hash12(cell+lot*61.+face.xz*7.+face.y*3.);
  vec3 c=pick<.22?vec3(.24,.055,.035):pick<.40?vec3(.030,.070,.15):pick<.52?vec3(.045,.13,.08):pick<.66?vec3(.27,.28,.28):
    pick<.80?vec3(.40,.20,.045):pick<.90?vec3(.50,.50,.47):vec3(.04,.19,.21);
  vec2 full=openShare(st,px,vec2(.012,.03),vec2(.988,.97));
  float fade=1.-smoothstep(.5,1.5,max(px.x,px.y));
  s.albedo=mix(vec3(.20,.15,.12),c*(.8+.3*noise2(local.xz*.9+local.y)),fade)*mix(.35,1.,full.x*full.y);
  s.rough=.55;
}
// One column of containers: ribbed plates in a frame, doors at one end, and a
// paint of its own for every tier.
void farCrate(inout Surface s,float lot){
  bool top=abs(face.y)>.5,end=abs(face.x)>.5;
  float tiers=max(1.,floor(size.y/2.6+.5)),rise=clamp((local.y/size.y+.5)*tiers,0.,tiers-.001);
  float tier=top?(face.y>0.?tiers-1.:0.):floor(rise),pick=hash12(vec2(tier*7.+1.,floor(lot*97.)));
  vec3 c=pick<.18?vec3(.24,.055,.035):pick<.36?vec3(.030,.075,.16):pick<.50?vec3(.045,.13,.08):pick<.64?vec3(.27,.28,.28):
    pick<.80?vec3(.42,.19,.035):pick<.90?vec3(.46,.45,.41):vec3(.035,.18,.20);
  vec2 rim=top?size.xz*.5-abs(local.xz):vec2(end?size.z*.5-abs(local.z):size.x*.5-abs(local.x),
    min(fract(rise),1.-fract(rise))*size.y/tiers);
  float edge=min(rim.x,rim.y),px=max(fwidth(end||top?local.z:local.x),.004),frame=1.-smoothstep(.10-px,.10+px,edge);
  float along=end||top?local.z:local.x,pitch=top?.46:.29,near=1.-smoothstep(.25,.75,px/pitch);
  float wave=sin(along*6.2832/pitch),grime=noise2(vec2(along*1.3,local.y*.35)+lot*40.);
  s.albedo=c*(.78+.30*noise2(local.xz*.5+local.yy*.7+lot*9.))*(1.+.20*wave*near*(1.-frame));
  s.albedo=mix(s.albedo,vec3(.10,.050,.028),.55*smoothstep(.62,.86,grime));
  if(end&&face.x<0.){
    // Two leaves with four locking bars.
    float bar=bandShare(abs(local.z)/.40,px/.40,.44,.56),gap=1.-smoothstep(.02,.02+px,abs(local.z));
    s.albedo=mix(s.albedo,vec3(.42,.42,.40),.75*bar*(1.-frame))*(1.-.7*gap);
    near=0.;
  }
  s.albedo*=1.-.45*frame*(1.-smoothstep(.02,.02+px,edge));
  vec3 east=normalize(top?vec3(0.,0.,1.):cross(vec3(0.,1.,0.),N)+1e-6);
  if(!top)s.normal=normalize(N+east*(.55*cos(along*6.2832/pitch)*near*(1.-frame)));
  s.rough=.55;
}
void farCabin(inout Surface s){
  s.albedo=base*(.92+.12*noise2(local.xy*.6+local.z));
  s.rough=.42;
  if(abs(face.y)>.5)return;
  float along=abs(face.x)>.5?local.z:local.x,wide=abs(face.x)>.5?size.z:size.x;
  float pitch=wide/max(1.,floor(wide/1.7+.5));
  vec2 at=vec2((along+wide*.5)/pitch,uv.y),px=max(fwidth(at),vec2(.002));
  vec2 pane=openShare(at,px,vec2(.10,.36),vec2(.90,.80));
  float glass=pane.x*pane.y,on=step(.35,hash12(floor(at)+size.xz));
  s.albedo=mix(s.albedo,vec3(.025,.03,.033),glass);
  s.rough=mix(s.rough,.08,glass);
  s.f0=mix(.04,.06,glass);
  s.emit+=vec3(1.,.70,.40)*(glass*on*(.05+.55*lampLevel()*clamp(climate.x*.9+climate.y*.6,0.,1.)));
}
// What a fire leaves of a boat: soot in clouds, rust where the paint fell off.
void farBurnt(inout Surface s,float lot){
  float cloud=noise2(local.xz*.8+local.y*.9+lot*13.),flake=noise2(local.xy*2.1+local.zz*1.7+lot*47.);
  s.albedo=mix(base*(.45+.9*cloud),vec3(.085,.040,.022),.6*smoothstep(.60,.82,flake));
  s.rough=.94;
}
void farPlain(inout Surface s,float style,float lot){
  bool boat=tint.a<-900.;
  if(boat)s.kind=${KIND.MOVING};
  if(style>=26.){shipSurface(s,style,lot);return;}
  if(style==10.){farCabin(s);return;}
  if(style==11.){farBurnt(s,lot);return;}
  if(style==12.){farCrate(s,lot);return;}
  if(style==13.){cargoBox(s,lot);return;}
  if(style==14.){cargoSheet(s,lot);return;}
  if(style==15.){cargoSteel(s,lot);return;}
  if(style==8.){farGround(s,lot);return;}
  if(style==9.){farCargo(s,lot);return;}
  // Stains stay where they are on the plating of a boat under way.
  vec3 at=boat?local:w,side=boat?face:N;
  float along=dot(at,normalize(cross(vec3(0.,1.,0.),side)+1e-5));
  float streak=noise2(vec2(along*.8,at.y*.06)+lot*30.),patina=noise2(vec2(along,at.y)*.35+lot*9.);
  s.albedo=base*(.80+.34*patina);
  s.rough=.85;
  if(style==7.){
    // Copper sheet: standing seams, green where rain runs, brown in the lee.
    float seam=bandShare(along/.62,max(fwidth(along)/.62,.01),0.,.12);
    s.albedo=mix(s.albedo,vec3(.075,.052,.036),.45*smoothstep(.55,.85,streak))*(1.-.30*seam);
    s.rough=.6;
  }else s.albedo*=1.-.34*smoothstep(.45,.85,streak)*(1.-abs(N.y));
  // The tide leaves a dark, green band on walls and piles.
  float tide=(1.-smoothstep(-3.1,-1.9,w.y+.5*(patina-.5)))*(boat?.45:1.);
  s.albedo=mix(s.albedo,vec3(.020,.026,.014)*(.7+.8*patina),tide*.88);
  s.rough=mix(s.rough,.35,max(tide*.7,climate.z*.5));
}

// What the body of a far building is made of beyond its windows. All of it is
// some metres wide, so it still reads from across the water.
struct Mass{
  float court;  // share of a recessed light court, open from the first floors up
  float shade;  // how dark the court is here, the sun comes in from one side
  float belt;   // projecting courses that go round the building
  float under;  // the shadow below such a course
  float foot;   // the lowest storeys, dressed in another stone
  float head;   // the last storeys under the cornice, with piers and arches
  float core;   // a stair and lift shaft without windows
  float brace;  // diagonals over many storeys
};
Mass massOf(float style,float lot,float along,float wide,float storey,float under_,float sunSide){
  vec4 dice=vec4(hash12(vec2(lot*617.,11.)),hash12(vec2(lot*523.,13.)),hash12(vec2(lot*741.,17.)),hash12(vec2(lot*389.,19.)));
  Mass m=Mass(0.,1.,0.,0.,0.,0.,0.,0.);
  float px=max(fwidth(along),.02),py=max(fwidth(w.y),.02),mid=along-.5*wide;
  bool old=style==2.||style==3.||style==4.;
  if(old&&wide>17.&&size.y>20.&&dice.x>.3){
    // One court in the middle, or two on a very wide front.
    float half_=wide*(.05+.045*dice.y),q=wide>34.&&dice.z>.5?abs(mid)-wide*.22:mid;
    m.court=(1.-smoothstep(half_-px,half_+px,abs(q)))*smoothstep(9.,9.+py,w.y);
    float across=clamp(.5+.5*mid/half_*sign(sunSide),0.,1.);
    m.shade=mix(.30,.62,smoothstep(.2,.9,1.-across));
  }
  if(style==2.||style==3.){
    float every=storey*(5.+floor(dice.y*6.)),y=w.y-.3,period=every;
    m.belt=bandShare(y/period,py/period,0.,.55/period);
    m.under=bandShare(y/period,py/period,1.-.8/period,1.);
    float low=storey*(2.+floor(dice.z*3.));
    m.foot=size.y>18.?1.-smoothstep(low-py,low+py,y):0.;
    float high=storey*(1.+floor(dice.w*3.));
    m.head=size.y>24.?1.-smoothstep(high-py,high+py,under_):0.;
  }
  if(style==1.||style==4.||style==0.&&dice.x>.6){
    float at=wide*(dice.w<.5?.13:.5),half_=1.7+1.6*dice.y;
    m.core=wide>14.?1.-smoothstep(half_-px,half_+px,abs(along-at)):0.;
  }
  if(style==5.&&dice.z>.45&&wide>14.&&size.y>50.){
    float v=abs(fract((w.y-.3)/(wide*1.25))*2.-1.)*wide,d=min(abs(along-v),abs(wide-along-v));
    m.brace=1.-smoothstep(.75-px,.75+px,d*.79);
  }
  return m;
}
void skylineSurface(inout Surface s){
  float style=floor(seed),lot=fract(seed);
  if(style>=6.){farPlain(s,style,lot);return;}
  if(abs(face.y)>.7){farRoof(s,lot);return;}
  vec4 own=vec4(hash12(vec2(lot*317.,1.)),hash12(vec2(lot*211.,2.)),hash12(vec2(lot*173.,5.)),hash12(vec2(lot*431.,7.)));
  bool side=abs(face.x)>.5;
  float wide=side?size.z:size.x,along=(side?local.z:local.x)+wide*.5;
  float under=(1.-uv.y)*size.y,corner=min(along,wide-along);

  // Bay and storey in metres. A whole number of bays fits every face.
  float bay=style==0.?1.45+.5*own.x:style==1.?2.9+1.5*own.x:style==2.?2.1+.7*own.x:
    style==3.?2.3+.9*own.x:style==4.?3.3+.9*own.x:1.35+.35*own.x;
  float storey=style==3.||style==4.?2.95+.35*own.y:3.7+.5*own.y;
  bay=wide/max(1.,floor(wide/bay+.5));
  vec2 grid=vec2(along/bay,(w.y-.3)/storey),px=max(fwidth(grid),vec2(.002));
  vec2 cell=floor(grid),key=vec2(lot*83.+face.x*17.,lot*41.+face.z*29.);
  float bayDetail=1.-smoothstep(.35,1.1,px.x),rowDetail=1.-smoothstep(.35,1.1,px.y),detail=bayDetail*rowDetail;

  vec2 lo,hi;
  if(style==0.){lo=vec2(.03,.24*own.z);hi=vec2(.97,.98);}
  else if(style==1.){lo=vec2(.02,.30+.12*own.z);hi=vec2(.98,.88);}
  else if(style==2.){lo=vec2(.24+.05*own.z,.26);hi=vec2(.76-.05*own.z,.84);}
  else if(style==3.){lo=vec2(.27+.05*own.z,.26);hi=vec2(.73-.05*own.z,.78);}
  else if(style==4.){lo=vec2(.14,.24);hi=vec2(.86-.2*own.z,.80);}
  else{lo=vec2(.07,.17);hi=vec2(.93,.90);}
  vec2 open=openShare(grid,px,lo,hi);
  float glass=open.x*open.y;

  // Suites share blinds and lamps along a floor, offices in longer runs.
  float run=style<2.||style==5.?3.+floor(own.w*4.):1.;
  float suiteDetail=1.-smoothstep(.35,1.1,max(px.x/run,px.y));
  float suite=mix(.5,hash12(vec2(floor(cell.x/run),cell.y)+key),suiteDetail),pane=mix(.5,hash12(cell+key+7.7),detail);
  float worked=mix(.5,hash12(vec2(cell.y,3.)+key),rowDetail);

  // Walls
  vec3 wall=base*(.92+.16*noise2(vec2(along,w.y)*.09+lot*70.));
  float lines=0.,rough=.86;
  if(style==0.){
    wall=mix(base*.75,vec3(.30,.32,.33),step(.7,own.w));
    rough=.35;
  }else if(style==1.){
    wall*=1.-.18*bandShare(grid.y,px.y,.0,.06);
  }else if(style==2.){
    // Piers run through, spandrels sit back in their shade.
    float pier=1.-bandShare(grid.x,px.x,lo.x,hi.x);
    wall*=mix(.52+.2*own.w,1.05,pier);
    float broad=1.-bandShare(grid.x/3.,px.x/3.,.09,.91);
    wall*=1.+.14*broad;
  }else if(style==3.){
    float sill=bandShare(grid.y,px.y,lo.y-.06,lo.y)*open.x;
    wall=mix(wall,vec3(.34,.31,.27),.7*max(sill,own.w>.5?bandShare(grid.y/4.,px.y/4.,.0,.05):0.));
  }else if(style==4.){
    // Every few bays a stack of balconies: bright slab edges, deep shade.
    float stack=step(.52,hash12(vec2(floor(cell.x/2.),lot*57.)))*bayDetail+.48*(1.-bayDetail);
    float slab=bandShare(grid.y,px.y,.0,.09),rail=bandShare(grid.y,px.y,.09,.36);
    wall=mix(wall,mix(wall*.42,vec3(.46,.45,.42),max(slab,rail*.35*own.z)),stack);
    glass*=1.-.35*stack*rail;
    s.ao*=1.-.35*stack*(1.-slab);
  }else{
    wall=mix(base*.42,base*.7,own.w);
    rough=.42;
    float fin=1.-bandShare(grid.x,px.x,.07,.93);
    wall*=1.+.7*fin;
  }

  vec3 way=normalize(cross(vec3(0.,1.,0.),N)+1e-6);
  Mass body=massOf(style,lot,along,wide,storey,under,dot(sun,way)*(dot(way,side?vec3(0.,0.,1.):vec3(1.,0.,0.))<0.?-1.:1.));
  // Another stone at the foot and round the head of the older houses.
  vec3 dressed=style==3.?mix(vec3(.44,.40,.33),vec3(.50,.47,.42),own.y):min(wall*1.16+.02,vec3(.66));
  wall=mix(wall,dressed*(1.-.22*bandShare((w.y-.3)/.9,max(fwidth(w.y)/.9,.01),0.,.12)),body.foot*(own.x>.3?.9:.25));
  if(style==2.||style==3.){
    // Under the cornice piers run through, and the spandrels are carved.
    float pier=1.-bandShare(grid.x,px.x,lo.x-.05,hi.x+.05);
    wall=mix(wall,mix(wall*.72,dressed,pier),body.head*.85);
    wall=mix(wall,dressed,body.belt*.85)*(1.-.46*body.under*(1.-body.head));
  }
  wall=mix(wall,wall*.86,body.core)*(1.-.10*body.core*bandShare(w.y/storey,px.y,0.,.05));
  glass*=1.-body.core*(style==0.?.55:.92);
  wall=mix(wall,base*.30+.05,body.brace*.9);
  glass*=1.-body.brace;
  wall*=mix(1.,body.shade,body.court);
  // Nothing far away is one clean colour: storeys, bays and weather differ.
  float storeyTone=hash12(vec2(floor(grid.y),lot*37.)),bayTone=hash12(vec2(floor(grid.x),lot*59.));
  wall*=1.+(.16*(storeyTone-.5)*rowDetail+.12*(bayTone-.5)*bayDetail);
  wall*=mix(.80,1.06,smoothstep(0.,34.,w.y));

  // Plant floors, cornices, parapets and the solid pier at each corner.
  float period=13.+floor(own.x*11.),plant=style==3.||style==4.?0.:bandShare(grid.y/period+own.y,px.y/period,.0,.075);
  bool crowned=size.y>9.;
  float top=style==0.||style==5.?3.4+3.*own.z:style==1.?2.6:1.5,py=max(fwidth(under),.02);
  float cap=crowned?1.-smoothstep(top-py,top+py,under):0.;
  float end=style<1.||style==5.?.0:style==1.?.35:.85;
  float quoin=end>0.?1.-smoothstep(end-fwidth(corner),end+fwidth(corner)+.01,corner):0.;
  float shut=max(max(plant,cap),quoin);
  glass*=1.-shut;
  float louver=1.-.45*bandShare(w.y/.55,max(fwidth(w.y)/.55,.01),.0,.45);
  wall=mix(wall,wall*.55*louver,max(plant,(style==0.||style==5.||style==1.?cap:0.)));
  if(style==2.||style==3.){
    float cornice=crowned?1.-smoothstep(.55,.55+py,under):0.;
    float drip=crowned?smoothstep(.55,.55+py,under)*(1.-smoothstep(1.3,1.3+py,under)):0.;
    wall=mix(wall,min(base*1.25+.05,vec3(.6)),cornice)*(1.-.45*drip*(1.-cornice));
  }
  // Rain streaks and soot under sills and ledges, more on old stone.
  float streak=noise2(vec2(along*.9,w.y*.035)+lot*40.);
  wall*=1.-(style>=2.&&style<5.?.24:.10)*smoothstep(.45,.85,streak);

  // Shops and lobbies take up the street floor.
  float shop=style<1.?0.:(1.-smoothstep(4.0,4.2+fwidth(w.y),w.y))*(1.-quoin);
  if(shop>0.){
    vec2 at=vec2(along/6.2+lot*5.,w.y/4.2),fp=vec2(fwidth(along)/6.2,fwidth(w.y)/4.2);
    vec2 front=openShare(at,max(fp,vec2(.002)),vec2(.06,.10),vec2(.94,.74));
    float who=hash12(vec2(floor(at.x),lot*97.));
    vec3 sign=mix(wall*.5,mix(vec3(.05,.08,.10),vec3(.30,.06,.04),who),step(.45,who));
    wall=mix(wall,mix(wall*.8,sign,bandShare(at.y,max(fp.y,.002),.76,.93)),shop);
    glass=mix(glass,front.x*front.y,shop);
  }

  // Panes: dark rooms, drawn blinds, coated or clear glass
  float drawn=smoothstep(.50,.54,pane)*step(1.-fract(grid.y),mix(.95,.25+.75*suite,detail));
  drawn=mix(.32,drawn,detail);
  vec3 room=mix(vec3(.018,.021,.024),base*.10,style==0.?.6:.1)*(.55+.9*pane);
  room=mix(room,vec3(.24,.23,.205),drawn*(style==0.||style==5.?.14:.55));
  room*=1.-.45*detail*smoothstep(hi.y-.16,hi.y,fract(grid.y));
  // Sash bars and mullions
  float middle=(lo.y+hi.y)*.5,bars=style==3.||style==2.?bandShare(grid.y,px.y,middle-.018,middle+.018):
    style==1.?bandShare(grid.x*2.,px.x*2.,.47,.53):0.;
  room=mix(room,wall*.8+.04,bars*.8);

  float f0=(style==0.?.13+.12*own.w:style==5.?.09+.05*own.w:style==1.?.08:.055)*(1.+.5*(pane-.5)*detail)*(1.-.5*body.court);
  s.albedo=mix(wall,room,glass);
  s.f0=mix(.04,f0,glass);
  s.rough=mix(rough,mix(.09,.05,own.z),pow(glass,.6));
  s.ao*=mix(1.,.86,glass*(1.-smoothstep(1.,5.,style)))*skyShare()*mix(1.,.62,body.court);
  // No two panes hang quite plumb: each one mirrors its own piece of sky.
  vec2 lean=(vec2(hash12(cell+key+3.1),hash12(cell+key+5.9))-.5)*(style==0.||style==5.?.030:.016)*detail*glass;
  vec3 east=side?vec3(0.,0.,1.):vec3(1.,0.,0.);
  east=normalize(cross(vec3(0.,1.,0.),N)+1e-6);
  s.normal=normalize(N+east*lean.x+vec3(0.,1.,0.)*lean.y);

  // Lamps. Offices light whole runs of a floor, flats single rooms.
  float dusk=clamp(climate.x*.95+climate.y*.62,0.,1.);
  float share=mix(.05,style==3.||style==4.?.34:.46,dusk)*(.55+.9*own.z);
  // Far away single windows melt into one grey. At night a few larger patches
  // keep their own share, so a tower still glitters.
  float still=nightTime(),patch_=hash12(floor(cell/vec2(5.,3.))+key+1.7);
  share=mix(share,share*mix(.62,.18+1.5*patch_*patch_*patch_,1.-suiteDetail),still);
  float roll=style==3.||style==4.?pane:.62*suite+.38*worked;
  float on=mix(share,smoothstep(-.03,.03,share-roll*mix(1.,.86,dusk)),style==3.||style==4.?detail:suiteDetail);
  vec3 lamp=mix(vec3(1.,.63,.30),vec3(.92,.94,.90),(style==3.||style==4.?.15:.75)*own.w);
  float glow=(.35+.65*pane)*(1.-.55*drawn)*mix(.10,mix(.66,.62,climate.y),dusk);
  s.emit+=lamp*(on*glow*glass*mix(1.,.42,max(still,.8*hour.y))*mains(w.xz));
  // Some towers floodlight their crowns at dusk.
  if(style==2.&&own.y>.45&&crowned)s.emit+=vec3(1.,.72,.42)*base*(climate.x*.55*lampLevel()*mains(w.xz)*(1.-glass)*exp(-under*.09));
}
`
