// The far shore, material 5. One instance per building mass. The integer
// part of the seed picks a way of building, the fraction gives each lot its
// own bays, floors, blinds and lamps. Openings are integrated over the whole
// pixel, so a facade keeps its brightness from one window down to a haze.
//
//   0 glass curtain wall      1 ribbon windows     2 limestone piers
//   3 punched brick           4 balcony flats      5 dark bronze grid
export const skylineGLSL=`
// Share of the pixel inside the opening lo..hi of a grid with period one.
vec2 openShare(vec2 x,vec2 px,vec2 lo,vec2 hi){
  vec2 a=x-.5*px,b=x+.5*px,wide=hi-lo;
  vec2 ia=floor(a)*wide+clamp(fract(a)-lo,vec2(0.),wide),ib=floor(b)*wide+clamp(fract(b)-lo,vec2(0.),wide);
  return mix(clamp((ib-ia)/px,0.,1.),wide,smoothstep(.8,1.8,px));
}
float bandShare(float x,float px,float lo,float hi){return openShare(vec2(x),vec2(px),vec2(lo),vec2(hi)).x;}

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
  s.ao=.6+.4*smoothstep(0.,3.,edge);
}

void skylineSurface(inout Surface s){
  float style=floor(seed),lot=fract(seed);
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
    float cornice=crowned?1.-smoothstep(.55,.55+py,under):0.,drip=crowned?bandShare(under/8.,py/8.,.07,.17):0.;
    wall=mix(wall,min(base*1.25+.05,vec3(.6)),cornice)*(1.-.45*drip*(1.-cornice));
  }
  // Rain streaks and soot under sills and ledges, more on old stone.
  float streak=noise2(vec2(along*.9,w.y*.035)+lot*40.);
  wall*=1.-(style>=2.&&style<5.?.24:.10)*smoothstep(.45,.85,streak);

  // Panes: dark rooms, drawn blinds, coated or clear glass
  float drawn=smoothstep(.50,.54,pane)*step(1.-fract(grid.y),mix(.95,.25+.75*suite,detail));
  drawn=mix(.32,drawn,detail);
  vec3 room=mix(vec3(.018,.021,.024),base*.10,style==0.?.6:.1);
  room=mix(room,vec3(.24,.23,.205),drawn*(style==0.||style==5.?.30:.62));
  room*=1.-.45*detail*smoothstep(hi.y-.16,hi.y,fract(grid.y));

  float f0=style==0.?.13+.12*own.w:style==5.?.09+.05*own.w:style==1.?.08:.055;
  s.albedo=mix(wall,room,glass);
  s.f0=mix(.04,f0,glass);
  s.rough=mix(rough,mix(.09,.05,own.z),pow(glass,.6));
  s.ao*=mix(1.,.86,glass*(1.-smoothstep(1.,5.,style)));
  // No two panes hang quite plumb: each one mirrors its own piece of sky.
  vec2 lean=(vec2(hash12(cell+key+3.1),hash12(cell+key+5.9))-.5)*(style==0.||style==5.?.030:.016)*detail*glass;
  vec3 east=side?vec3(0.,0.,1.):vec3(1.,0.,0.);
  east=normalize(cross(vec3(0.,1.,0.),N)+1e-6);
  s.normal=normalize(N+east*lean.x+vec3(0.,1.,0.)*lean.y);

  // Lamps. Offices light whole runs of a floor, flats single rooms.
  float dusk=clamp(climate.x*.95+climate.y*.62,0.,1.);
  float share=mix(.05,style==3.||style==4.?.34:.46,dusk)*(.55+.9*own.z);
  float roll=style==3.||style==4.?pane:.62*suite+.38*worked;
  float on=mix(share,smoothstep(-.03,.03,share-roll*mix(1.,.86,dusk)),style==3.||style==4.?detail:suiteDetail);
  vec3 lamp=mix(vec3(1.,.63,.30),vec3(.92,.94,.90),(style==3.||style==4.?.15:.75)*own.w);
  float glow=(.35+.65*pane)*(1.-.55*drawn)*mix(.10,mix(.62,.40,climate.y),dusk);
  s.emit+=lamp*(on*glow*glass);
  // Some towers floodlight their crowns at dusk.
  if(style==2.&&own.y>.45&&crowned)s.emit+=vec3(1.,.72,.42)*base*(climate.x*.55*(1.-glass)*exp(-under*.09));
}
`
