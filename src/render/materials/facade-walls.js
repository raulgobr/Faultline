// Opaque parts of a facade: masonry, metal, the panels between two windows
// and what lies on them. Each photograph is laid at its real size, see
// public/art/pbr/manifest.json. Dirt is in facade-weather.js, carved and
// built-up parts are in facade-trim.js.

export const facadeWallsGLSL=`
const float BRICK_TILE=2.,STONE_TILE=2.,CONCRETE_TILE=3.,PANEL_TILE=2.,PLASTER_TILE=2.;

// Ashlar: courses of blocks, every second one shifted by half a block.
// Returns the share of joints, tone is a random value per block.
float ashlar(vec2 at,vec2 block,vec2 h,float key,float gap,out float tone){
  vec2 g=at/block;
  g.x+=.5*mod(floor(g.y),2.);
  vec2 k=h/block;
  tone=mix(hash12(floor(g)+key)-.5,0.,smoothstep(.2,.8,max(k.x,k.y)));
  return 1.-share(g.x-.5,1.-gap/block.x,k.x)*share(g.y-.5,1.-gap/block.y,k.y);
}
// Light colours are plaster on the same houses, as plastered() has it in
// areas/oldtown-houses.js. It has come off in places down to the brick.
void plasterWall(inout Surface m,Site a,vec2 h){
  vec4 old=texture(turbulence,a.metres*.043+a.luck.xy*3.);
  float worn=old.r*.62+old.a*.38-mix(.75,.675,a.luck.x),gone=smoothstep(0.,.005,worn),rim=smoothstep(-.012,0.,worn)*(1.-gone);
  vec2 course_=vec2(fract(a.metres.x/.22+.5*floor(a.metres.y/.075)),fract(a.metres.y/.075))-.5;
  float grout=max(share(course_.x,.06,h.x/.22),share(course_.y,.16,h.y/.075));
  m.albedo=base*(.9+.12*a.luck.z);
  pbr(m,STUCCO,a.metres/pieceTile[STUCCO]+a.luck.xy,a.along,a.up,.75);
  m.albedo*=1.+.4*soil.cloud+.5*soil.run;
  // Damp climbs from the ground and paint has been renewed in squares.
  m.albedo*=mix(vec3(1.),vec3(.74,.72,.64),exp(-(a.level*4.+fract(uv.y)*4.)*.9)*(.4+.9*soil.spot));
  m.albedo=mix(m.albedo*(1.-.3*rim),mix(vec3(.27,.105,.066),vec3(.33,.29,.23),grout)*(1.+.6*soil.cloud),gone);
  m.rough=max(m.rough,.8);
}
void brickWall(inout Surface m,Site a,Layout l,vec2 p,float y,vec2 h){
  // The authored colour is that of the bricks. Mortar fills a sixth of the wall.
  m.albedo=mix(base*vec3(1.,1.14,.86),vec3(.36,.3,.21),.16)*(.92+.25*a.luck.z);
  int photo_=a.luck.w<.5?BRICK:BRICK_OLD;
  pbr(m,photo_,a.metres/pieceTile[photo_]+a.luck.xy,a.along,a.up,1.);
  m.albedo*=1.+.62*soil.cloud+.42*soil.run;
  mended(m,a,h);
  // Salt blooms where the wall is damp.
  float salt=smoothstep(.56,.8,soil.spot)*smoothstep(.42,.7,soil.fine)*(1.-smoothstep(.1,.5,h.y));
  m.albedo=mix(m.albedo,vec3(.50,.45,.39),.42*salt);
  m.rough=max(m.rough,.72);
  if((a.level>.5||a.plain)&&!a.close)brickTrim(m,a,l,p,y,h);
  if(a.luck.y>=.5&&!a.close)downpipe(m,a,(fract(uv.x+.5)-.5)*a.width,y,h);
  grime(m,a,y,y>3.64?4.6-y:3.46-y,.8);
}
void gridWall(inout Surface m,Site a,Layout l,vec2 p,vec2 spot,vec2 cellSize,vec2 h){
  // Precast frames meet in the middle of each pier and at the floor line.
  float joint=max(band(min(spot.x,cellSize.x-spot.x),.009,h.x),band(spot.y-3.6,.009,h.y));
  vec2 own=vec2(floor(uv.x*l.count),floor(uv.y+.1));
  float tone=hash12(own+a.lot)-.5,far=1.-smoothstep(.2,.8,max(h.x,h.y)/2.);
  m.albedo=mix(vec3(.43,.405,.36),vec3(.33,.335,.33),a.luck.w);
  pbr(m,CONCRETE,a.metres/CONCRETE_TILE+a.luck.xy,a.along,a.up,.45);
  m.albedo*=(1.+.24*tone*far+.7*soil.run+.5*soil.cloud)*(1.-.62*joint);
  m.rough=clamp(m.rough,.6,.95);
  splay(m,a,l,p,spot.y,cellSize,h);
  grime(m,a,spot.y,3.78-spot.y,1.);
}
void stoneWall(inout Surface m,Site a,Layout l,vec2 p,vec2 spot,vec2 cellSize,vec2 h){
  bool deco=a.family==DECO,foot=a.level<2.5&&!a.close;
  // The two lowest storeys have coarser blocks with open joints.
  float tone,high=deco?1.:foot?1.:.8,gap=foot?.05:.012;
  float joint=ashlar(vec2(uv.x*a.width,uv.y*4.),vec2(a.width/(foot?2.:4.),high),h,a.lot,gap,tone);
  m.albedo=base*(deco?.92:.84)*mix(vec3(1.05,.99,.91),vec3(.93,.95,.97),a.luck.w);
  // Neighbours in one street are not all of the same quarry. The photograph of
  // sandstone shows blocks of its own, which fall across the courses that are
  // drawn here and cut into the models, so only its colour is used.
  int photo_=deco||a.luck.w<.8?LIMESTONE:GRANITE;
  if(!deco&&a.luck.w>=.45&&a.luck.w<.8)m.albedo*=vec3(1.05,.95,.80);
  pbr(m,photo_,a.metres/pieceTile[photo_]+a.luck.xy,a.along,a.up,.8);
  m.albedo*=(1.+.42*tone+.9*soil.run+.62*soil.cloud)*(1.-(foot?.62:.58)*joint);
  m.rough=clamp(m.rough,.55,.95);
  if(foot){
    // Rounded edges: each block catches the light on top and shades below.
    float t=fract(uv.y*4./high)*high,soft=resolved(.16,2.*h.y);
    m.normal=normalize(m.normal+a.up*(band(high-t-.05,.03,h.y)-band(t-.05,.03,h.y))*.5*soft);
  }
  if(deco){if(!a.close)decoTrim(m,a,l,p,spot.y,h);grime(m,a,spot.y,mod(a.level,5.)<.5?3.78-spot.y:4.,.8);return;}
  if(!a.close)stoneTrim(m,a,l,p,spot,cellSize,h);
  grime(m,a,spot.y,mod(a.level,5.)==2.?3.4-spot.y:4.,1.1);
}
void pierWall(inout Surface m,Site a,Layout l,vec2 spot,vec2 cellSize,vec2 h){
  bool metal=a.luck.y>.55;
  float side=min(spot.x,cellSize.x-spot.x),joint=band(fract(uv.y*2.)-.5,.0035,h.y*.5);
  float tone=hash12(floor(vec2(uv.x*l.count+.5,uv.y*2.+.5))+a.lot)-.5;
  m.albedo=metal?vec3(.33,.342,.335):mix(vec3(.45,.44,.41),vec3(.37,.375,.365),a.luck.w);
  pbr(m,metal?METAL_PANEL:LIMESTONE,a.metres/(metal?PANEL_TILE:STONE_TILE)+a.luck.xy,a.along,a.up,.7);
  m.albedo*=(1.+.22*tone+.6*soil.run+.36*soil.cloud)*(1.-.62*joint);
  m.rough=metal?clamp(m.rough*.7,.3,.5):clamp(m.rough,.5,.9);
  // Thin sheet is never flat: it bulges between its fixings.
  if(metal){
    m.f0=.16;
    m.normal=normalize(m.normal+a.along*tone*.05+a.up*(fract(uv.y*2.)-.5)*.07*resolved(1.,2.*h.y));
  }
  // The return of the pier is a separate piece, with a dark line before it.
  m.albedo*=1.-.45*band(side-l.pier+.05,.008,h.x);
  grime(m,a,spot.y,4.,.5);
}
// Metal caps of the curtain walls. Each has a lit edge, a shaded one and a
// black gasket on both sides.
void capWall(inout Surface m,Site a,Layout l,vec2 spot,vec2 cellSize,vec2 h){
  bool bright=a.family==CURTAIN&&a.luck.w>.5;
  float x=spot.x<.5*cellSize.x?spot.x:spot.x-cellSize.x,half_=max(l.pier,.01),fine=resolved(half_,2.*h.x);
  m.albedo=bright?vec3(.40,.41,.42):base*.22+.022;
  m.rough=bright?.36:.42;
  m.f0=bright?.2:.07;
  m.albedo*=(1.+.25*soil.run)*(1.-.7*band(half_-abs(x),half_*.16,h.x));
  m.normal=normalize(m.normal+a.along*clamp(x/half_,-1.,1.)*.55*fine);
  // Lengths of extrusion are spliced at every floor.
  m.albedo*=1.-.6*band(spot.y-3.5,.008,h.y);
}
// spot: metres from the left edge of the opening's cell and above the floor.
void facadeWall(inout Surface m,Site a,Layout l,vec2 spot,vec2 cellSize,vec2 h){
  vec2 p=vec2(spot.x-.5*cellSize.x,spot.y-.5*(l.head+l.sill)),size=vec2(cellSize.x-2.*l.pier,l.head-l.sill);
  m.f0=.04;
  if(a.family==BRICKWORK){
    if(max(base.r,max(base.g,base.b))>.5)plasterWall(m,a,h);
    else brickWall(m,a,l,p,spot.y,h);
  }else if(a.family==GRID)gridWall(m,a,l,p,spot,cellSize,h);
  else if(a.family==STONE||a.family==DECO)stoneWall(m,a,l,p,spot,cellSize,h);
  else if(a.family==PIERS){pierWall(m,a,l,spot,cellSize,h);return;}
  else{capWall(m,a,l,spot,cellSize,h);return;}
  if(!l.strip)m.albedo*=1.-.62*sillStain(a,l,p,size,spot.y,h);
}

// The strip between two windows of one opening. at: metres from the middle of
// the opening and above the floor.
void spandrel(inout Surface m,Site a,Layout l,vec2 at,vec2 size,vec2 h,float key){
  float tone=hash12(vec2(key,a.level+.5))-.5;
  // The panel starts above this storey's window and ends below the next one.
  float up=at.y>l.head?at.y-l.head:at.y+4.-l.head,high=4.-l.head+l.sill;
  m.f0=.045;
  if(a.family==CURTAIN){glassSpandrel(m,a,l,at,up,high,size,h,tone);return;}
  if(a.family==DECO){castSpandrel(m,a,at,up,high,size,h);return;}
  float edge=min(min(up,high-up),.5*size.x-abs(at.x)),kind=fract(a.luck.z*7.3);
  if(a.family==PIERS){
    m.albedo=mix(vec3(.062,.055,.05),vec3(.10,.112,.118),a.luck.w)*(1.+.5*tone+.5*soil.run);
    m.rough=.3;
    m.f0=.05;
  }else{
    m.albedo=(base*.2+.02)*(1.+.42*tone+.5*soil.run);
    m.rough=.36;
    m.f0=.07;
  }
  // Pressed sheets: upright ribs, a raised field, or flat with a cross break.
  float field=over(edge-.09,max(h.x,h.y));
  if(kind<.4){
    float ribs=.17,wave=fract(at.x/ribs)-.5;
    m.normal=normalize(m.normal+a.along*clamp(wave*9.,-1.,1.)*.42*field*resolved(ribs,2.*h.x));
    m.albedo*=1.-.30*field*(share(at.x/ribs,.34,h.x/ribs)-.34);
  }else if(kind<.75){
    vec2 rim=vec2(sign(at.x)*band(.5*size.x-abs(at.x)-.12,.03,h.x),band(high-up-.12,.03,h.y)-band(up-.12,.03,h.y));
    m.normal=normalize(m.normal-(a.along*rim.x+a.up*rim.y)*.5);
    m.albedo*=1.+.10*field;
  }else m.normal=normalize(m.normal+(a.along*at.x/size.x-a.up*(up/high-.5))*.05);
  // Dirt gathers above the lower edge, and the head of the window drips on it.
  m.albedo*=1.-.28*exp(-up*5.)-.45*min(band(up-.03,.012,h.y)+band(high-up-.03,.012,h.y),1.);
}
`
