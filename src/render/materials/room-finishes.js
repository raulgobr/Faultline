// Walls, floors and ceilings inside buildings.
export const roomFinishesGLSL=`
// Rolled paint with the faint orange skin that a roller leaves.
void rolled(inout Surface s,RoomFace f,vec3 tone,float rough){
  vec2 at=f.m+f.key*13.;
  float skin=speck(at,.0045,f.px)+.6*speck(at,.0019,f.px);
  s.albedo=tone*(.965+.05*noise2(at*.8)+.03*skin);
  s.rough=rough;
  dent(s,f,vec2(speck(at+3.,.0045,f.px),speck(at+9.,.0045,f.px))*.09);
}
void wallCover(inout Surface s,RoomFace f,float code,float up,bool whole){
  float cover=floor(code/16.);
  vec3 paint=roomPaint[int(mod(code,16.))];
  // Along the wall in world metres, so that pieces of one wall agree.
  float along=abs(face.x)>.5?w.z:w.x;
  vec2 at=vec2(along,up);
  rolled(s,f,paint,.82);
  if(cover==C_TILES){
    if(up<2.16){
      s.albedo=paint*(.95+.08*hash12(floor(at/vec2(.2,.1))));
      s.rough=.13;
      tiled(s,f,at,vec2(.2,.1),.0016,vec3(.42,.41,.38),.5);
    }else if(up<2.185)s.rough=.3;
  }else if(cover==C_SLATS){
    float p=.045,i=floor(along/p),x=(fract(along/p)-.5)*p,gap=smoothstep(.0135-f.px*.5,.0145+f.px*.5,abs(x))*resolved(p*.7,f.px);
    s.albedo=timber(s,f,vec3(.20,.115,.062),vec2(up,along),hash12(vec2(i,3.)))*(.86+.28*hash12(vec2(i,9.)));
    s.albedo=mix(s.albedo*mix(.62,1.,resolved(p*.7,f.px)),vec3(.012),gap);
    s.ao=1.-.75*gap;
    dent(s,f,vec2(sign(x)*smoothstep(.0105,.0135,abs(x))*.55*(1.-gap)*resolved(p,f.px),0.));
  }else if(cover==C_MARBLE){
    vec2 slab=floor(at/vec2(1.3,1.9));
    s.albedo=marble(vec3(.62,.6,.56),at+hash22(slab)*7.,f.px);
    s.rough=.12;
    tiled(s,f,at,vec2(1.3,1.9),.0012,vec3(.12,.11,.1),0.);
  }else if(cover==C_BRICK){
    vec3 c=photo(BRICK,at/2.);
    s.albedo=mix(vec3(luma(c)),c,.8)*.92;
    s.rough=.9;
    vec4 d=texture(pbrDetail,vec3(at/2.,float(BRICK)));
    dent(s,f,-(d.rg*2.-1.)*.8);
  }else if(cover==C_BOARDS){
    // Bare plasterboard: taped joints and rows of filled screws.
    float joint=abs(fract(along/1.2)-.5)*1.2,tape=smoothstep(.09,.07,abs(joint-.6)+.06*noise2(at*9.));
    vec2 screw=(fract(vec2(along/.6,up/.3))-.5)*vec2(.6,.3);
    s.albedo=mix(vec3(.43,.44,.42),vec3(.72,.71,.67),max(tape,smoothstep(.028,.02,length(screw)+.01*noise2(at*50.))));
    s.rough=.93;
  }else if(cover==C_PAPER){
    float stripe=smoothstep(-.02,.02,abs(fract(along/.24)-.5)-.25);
    s.albedo=mix(s.albedo,s.albedo*.8,stripe);
  }else if(cover==C_DADO){
    // Panelling up to a rail at 1.05 m, paint above it.
    if(up<1.02&&whole){
      vec2 panelAt=(fract(at/vec2(.78,1.02))-.5)*vec2(.78,1.02)-vec2(0.,.03),e=vec2(.3,.36)-abs(panelAt);
      float bead=min(e.x,e.y);
      s.albedo=mix(paint,vec3(.70,.68,.62),.62);
      s.rough=.38;
      vec2 to=e.x<e.y?vec2(sign(panelAt.x),0.):vec2(0.,sign(panelAt.y));
      dent(s,f,to*(grooveSlope(bead,.012,.02,f.px)));
      s.ao=1.-.35*groove(bead,.007,f.px);
    }else if(up<1.075&&whole){
      s.albedo=vec3(.70,.68,.62);s.rough=.35;
      dent(s,f,vec2(0.,(up-1.047)*18.));
    }
  }
  if(!whole)return;
  // Skirting board, with the dark line where it meets floor and wall.
  if(up<.098&&cover!=C_TILES){
    vec3 board=cover==C_SLATS||cover==C_MARBLE?vec3(.05,.045,.04):vec3(.66,.64,.59);
    s.albedo=board*(.96+.04*noise2(vec2(along*2.,up*40.)));
    s.rough=.36;
    s.normal=N;
    dent(s,f,vec2(0.,smoothstep(.082,.097,up)*.8));
    s.ao=min(s.ao,mix(.6,1.,smoothstep(0.,.014,up)));
  }else if(up<.112)s.ao*=mix(.7,1.,smoothstep(.098,.112,up));
  // Hands and shoes leave marks where people pass.
  s.albedo*=1.-.10*smoothstep(1.4,.2,up)*noise2(at*vec2(1.3,2.1)+f.key*9.);
}
// What a hole in a partition shows of its core: two boards with wool between
// them, or brick.
void tornCore(inout Surface s,bool thinX,bool masonry,float px){
  float across=abs(thinX?local.x:local.z),skin=.5*(thinX?size.x:size.z)-across;
  vec2 at=vec2(dot(w,vec3(1.,.31,1.)),w.y+.37*w.x);
  float crumb=.5+speck(at,.0164,px),fine=.5+speck(at,.0053,px);
  s.rough=.96;
  if(masonry){
    float joint=smoothstep(.09,.05,abs(fract(w.y/.083)-.5)*.9);
    s.albedo=mix(vec3(.36,.34,.30),vec3(.27,.105,.062)*(.75+.6*crumb),joint)*(.8+.4*fine);
    s.ao=.6+.4*crumb;
    return;
  }
  float board=step(skin,.0145+.006*crumb);
  s.albedo=mix(vec3(.25,.19,.09)*(.45+1.1*fine),vec3(.66,.65,.61)*(.86+.2*crumb),board);
  s.ao=mix(.5,1.,board);
}
// Pieces of a torn wall carry one more code: their edges show the core. 1 is a
// wall that is thin along x, 2 one that is thin along z.
void roomWall(inout Surface s,RoomFace f){
  float codes=floor(seed/64.),cut=floor(codes/16384.),front=mod(codes,128.),back=mod(floor(codes/128.),128.);
  bool thinX=cut>0.?cut<1.5:size.x<size.z;
  float side=thinX?face.x:face.z;
  // A wall with holes in it is in pieces, so height counts from the floor of
  // the storey. In a building that falls it counts from the piece.
  bool falls=mover>.5,whole=!falls||size.y>3.5;
  float up=falls?local.y+size.y*.5+(whole?0.:2.2):mod(w.y-.21,4.)-.01;
  if(abs(side)<.5||abs(face.y)>.5){
    if(cut>0.)tornCore(s,thinX,floor(front/16.)==C_BRICK||floor(back/16.)==C_BRICK,f.px);
    else rolled(s,f,roomPaint[int(mod(front,16.))],.8);
    return;
  }
  wallCover(s,f,side>0.?front:back,up,whole);
}
void carpetSurface(inout Surface s,RoomFace f,float kind){
  vec2 at=w.xz;
  float loops=speck(at,.0042,f.px)+.5*speck(at+5.,.0021,f.px),wear=noise2(at*.45);
  if(kind==1.){
    // Tiles of half a metre, the pile turned a quarter from one to the next.
    vec2 i=floor(at/.5),d=(fract(at/.5)-.5)*.5;
    float turn_=mod(i.x+i.y,2.),r=hash12(i+7.);
    vec2 rib=turn_>.5?at:at.yx;
    loops+=.55*(fract(rib.x/.0062)-.5)*resolved(.0062,f.px);
    s.albedo=base*(.86+.13*turn_+.16*r+.05*sin(rib.x*39.+r*20.)*resolved(.12,f.px));
    s.albedo*=1.-.3*max(groove(.25-abs(d.x),.0012,f.px),groove(.25-abs(d.y),.0012,f.px));
  }else if(kind==2.){
    // A runner: a border along both sides and a small repeated figure.
    vec2 e=f.half_-abs(f.m);
    float edge_=min(e.x,e.y);
    vec2 cell=(fract(at/.21)-.5)*2.;
    float figure=smoothstep(.62,.5,abs(cell.x)+abs(cell.y))-smoothstep(.34,.22,abs(cell.x)+abs(cell.y));
    vec3 light=mix(base,vec3(.52,.43,.28),.62);
    s.albedo=mix(base,light,figure*.55*resolved(.15,f.px));
    s.albedo=mix(s.albedo,light,smoothstep(.012,.01,abs(edge_-.22))+smoothstep(.004,.003,abs(edge_-.255)));
    s.albedo=mix(s.albedo,base*.5,step(edge_,.17));
  }else if(kind==3.){
    float rib=fract(at.x/.012);
    s.albedo=base*(.7+.5*rib*resolved(.012,f.px));
  }else s.albedo=base*(.95+.1*noise2(at*1.7));
  s.albedo*=(1.+.8*loops)*(.88+.18*wear);
  s.rough=1.;
  dent(s,f,vec2(loops,speck(at+11.,.0042,f.px))*.42);
}
void plankSurface(inout Surface s,RoomFace f){
  vec2 at=w.xz,board=vec2(1.42,.145);
  float row=floor(at.y/board.y);
  at.x+=hash12(vec2(row,3.))*board.x;
  vec2 i=vec2(floor(at.x/board.x),row),d=(fract(at/board)-.5)*board;
  float r=hash12(i+1.7);
  s.albedo=timber(s,f,base*(.74+.46*r),at+r*vec2(9.,3.),r);
  s.albedo*=mix(vec3(1.),vec3(1.06,.97,.86),hash12(i+5.));
  vec2 e=board*.5-abs(d);
  float line=max(groove(e.x,.0011,f.px),groove(e.y,.0013,f.px));
  s.albedo*=1.-.72*line;
  float worn=noise2(w.xz*.8)*.5+noise2(w.xz*3.1)*.5;
  s.rough=clamp(.27+.22*worn+.05*r+.4*line,.2,.95);
  dent(s,f,(hash22(i)-.5)*.007-sign(d)*vec2(smoothstep(.005,.0015,e.x),smoothstep(.005,.0015,e.y))*.4*resolved(.012,f.px));
}
void tileSurface(inout Surface s,RoomFace f,float kind){
  bool level_=abs(face.y)>.5;
  vec2 at=level_?w.xz:vec2(abs(face.x)>.5?w.z:w.x,f.m.y),tile=kind==3.?vec2(.2,.1):kind==1.?vec2(.2):kind==2.?vec2(.33):vec2(.6);
  vec2 i=floor(vec2(at.x+(kind==3.?.5:0.)*tile.x*mod(floor(at.y/tile.y),2.),at.y)/tile);
  float r=hash12(i+2.);
  s.albedo=base*(.9+.14*r)*(.95+.09*noise2(at*6.+r*9.));
  // Kitchens often have a chequered floor.
  if(kind==2.&&mod(i.x+i.y,2.)>.5)s.albedo=mix(s.albedo,vec3(luma(base)>.3?.06:.55),.86);
  s.rough=kind==3.?.12:.24+.1*noise2(at*2.3);
  tiled(s,f,at,tile,.0019,vec3(.30,.29,.27),kind==3.?.5:0.);
}
void stoneSurface(inout Surface s,RoomFace f,float kind){
  bool level_=abs(face.y)>.5;
  if(kind==2.){
    // One solid piece: worktops, counters, table tops.
    vec3 at=local+f.key*5.;
    s.albedo=marble(base,abs(face.y)>.5?at.xz:abs(face.x)>.5?at.zy:at.xy,f.px)*(.97+.06*speck(f.m,.004,f.px));
    s.rough=.13;
    return;
  }
  vec2 at=level_?w.xz:f.m;
  if(kind==1.){
    // Terrazzo: chips of three stones in tinted cement, brass strips.
    vec2 q=at/.017,i=floor(q);
    float near=9.;vec2 pick_=i;
    for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){
      vec2 o=i+vec2(x,y),c=o+.5+(hash22(o)-.5)*.8;
      float d=length(q-c)/(.28+.34*hash12(o+3.));
      if(d<near){near=d;pick_=o;}
    }
    float r=hash12(pick_+8.),chip=smoothstep(1.05,.9,near)*resolved(.02,f.px);
    vec3 c=r<.4?vec3(.62,.58,.51):r<.72?vec3(.16,.14,.12):vec3(.33,.17,.10);
    s.albedo=mix(base*.86,c,chip*.85)*(.94+.1*noise2(at*.7));
    s.rough=.16+.05*noise2(at*3.);
    vec2 e=.6-abs(fract(at/1.2)-.5)*1.2;
    float strip=max(groove(e.x,.002,f.px),groove(e.y,.002,f.px));
    s.albedo=mix(s.albedo,vec3(.42,.31,.13),strip);
    return;
  }
  vec2 tile=vec2(.9),i=floor(at/tile);
  float r=hash12(i+4.);
  vec2 q=(r<.5?at:at.yx*vec2(1.,-1.))+hash22(i)*5.;
  s.albedo=marble(base,q,f.px)*(.93+.12*r);
  float worn=noise2(at*.6)*.6+noise2(at*2.7)*.4;
  s.rough=.09+.12*worn;
  tiled(s,f,at,tile,.0011,vec3(.14,.13,.12),0.);
}
void hungCeiling(inout Surface s,RoomFace f,float kind){
  if(face.y>0.){s.albedo=vec3(.3);return;}
  vec2 at=w.xz;
  if(kind==1.){rolled(s,f,base,.95);return;}
  if(kind==2.){
    // Large smooth fields with a shadow gap between them.
    rolled(s,f,base,.9);
    vec2 d=(fract(at/2.6)-.5)*2.6,e=1.3-abs(d);
    float gap=max(groove(e.x,.006,f.px),groove(e.y,.006,f.px));
    s.albedo*=1.-.86*gap;
    return;
  }
  vec2 tile=vec2(.6),i=floor(at/tile),d=(fract(at/tile)-.5)*tile,e=tile*.5-abs(d);
  float r=hash12(i+9.),holes=speck(at,.0036,f.px)+.8*speck(at,.0085,f.px);
  s.albedo=base*(.93+.05*r)*(1.+.42*min(holes,0.)*2.);
  // Now and then an old stain or a panel that is not quite closed.
  s.albedo=mix(s.albedo,vec3(.42,.31,.17),step(.965,r)*smoothstep(.22,.2,length(d+.04))*smoothstep(.1,.2,length(d+.04))*.4);
  s.rough=.96;
  float rail=max(smoothstep(.0125+f.px,.0125,e.x),smoothstep(.0125+f.px,.0125,e.y));
  s.albedo=mix(s.albedo,vec3(.66,.655,.63),rail);
  s.rough=mix(s.rough,.45,rail);
  float lip=max(groove(e.x-.014,.0016,f.px),groove(e.y-.014,.0016,f.px));
  s.albedo*=1.-.55*lip;
  dent(s,f,vec2(speck(at+4.,.0036,f.px))*.5*(1.-rail)+step(.93,r)*(hash22(i)-.5)*.02);
}
void rawFloor(inout Surface s,RoomFace f){
  // Also the front of a stair, which must not show the floor in stripes.
  vec2 at=abs(face.y)>.5?w.xz:vec2(abs(face.x)>.5?w.z:w.x,w.y);
  s.albedo=base;
  pbr(s,CONCRETE,at/3.,f.t,f.b,.75);
  s.albedo*=.82+.3*noise2(at*.5)-.12*smoothstep(.55,.75,noise2(at*1.3));
  s.rough=.6+.2*noise2(at*.9);
}
`
