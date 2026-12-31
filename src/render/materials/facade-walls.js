// Opaque parts of a facade: masonry, metal, the panels between two windows
// and the weather on them. Each photograph is laid at its real size, see
// public/art/pbr/manifest.json.
export const facadeWallsGLSL=`
const float BRICK_TILE=2.,STONE_TILE=2.,CONCRETE_TILE=3.,PANEL_TILE=2.,PLASTER_TILE=2.;

// Rain carries dirt down in long streaks. Around 0, about +-.5.
float runoff(Site a){
  vec4 t=texture(turbulence,a.metres*vec2(.17,.011)+a.luck.xy*7.);
  return (t.r-.5)*.62+(t.b-.5)*.38;
}
float blotches(Site a){
  vec4 t=texture(turbulence,a.metres*vec2(.031,.024)+a.luck.zw*5.);
  return (t.r-.5)*.7+(t.g-.5)*.4;
}
// Ashlar: courses of blocks, every second one shifted by half a block.
// Returns the share of joints, tone is a random value per block.
float ashlar(vec2 at,vec2 block,vec2 h,float key,out float tone){
  vec2 g=at/block;
  g.x+=.5*mod(floor(g.y),2.);
  vec2 k=h/block;
  tone=mix(hash12(floor(g)+key)-.5,0.,smoothstep(.2,.8,max(k.x,k.y)));
  return 1.-share(g.x-.5,1.-.011/block.x,k.x)*share(g.y-.5,1.-.011/block.y,k.y);
}

// A stone course that stands a few centimetres proud: its top catches the
// sky, and it shades the wall below for as far as the sun is high.
void course(inout Surface m,Site a,float y,float low,float high,float part,float h){
  bool lit=a.light.z>.02&&a.light.y>0.;
  float reach=lit?clamp(.07*a.light.y/a.light.z,.03,.35):.09;
  float body=(over(y-low,h)-over(y-high,h))*part,shade=(over(y-low+reach,h)-over(y-low,h))*part;
  m.albedo*=(1.+.1*body)*(1.-mix(.62,.28,lit?climate.y:1.)*shade);
  m.normal=normalize(m.normal+a.up*band(y-high+.02,.02,h)*part*.9);
}
// spot: metres from the left edge of the opening's cell and above the floor.
void facadeWall(inout Surface m,Site a,Layout l,vec2 spot,vec2 cellSize,vec2 h){
  float run=runoff(a),patchy=blotches(a),tone=0.,joint=0.;
  m.f0=.04;
  // Light colours are plaster on the same houses, as plastered() has it in
  // areas/oldtown-houses.js. It has come off in places down to the brick.
  if(a.family==BRICKWORK&&max(base.r,max(base.g,base.b))>.5){
    vec4 old=texture(turbulence,a.metres*.043+a.luck.xy*3.);
    float worn=old.r*.62+old.a*.38-mix(.75,.675,a.luck.x),gone=smoothstep(0.,.005,worn),rim=smoothstep(-.012,0.,worn)*(1.-gone);
    vec2 course=vec2(fract(a.metres.x/.22+.5*floor(a.metres.y/.075)),fract(a.metres.y/.075))-.5;
    float grout=max(share(course.x,.06,h.x/.22),share(course.y,.16,h.y/.075));
    m.albedo=base*(.9+.12*a.luck.z);
    pbr(m,PLASTER,a.metres/PLASTER_TILE+a.luck.xy,a.along,a.up,.6);
    m.albedo*=1.+.34*patchy+.42*run;
    m.albedo=mix(m.albedo*(1.-.3*rim),mix(vec3(.27,.105,.066),vec3(.33,.29,.23),grout)*(1.+.6*patchy),gone);
    m.rough=max(m.rough,.8);
    return;
  }
  if(a.family==BRICKWORK){
    // The authored colour is that of the bricks. Mortar fills a sixth of the wall.
    m.albedo=mix(base*vec3(1.,1.14,.86),vec3(.36,.3,.21),.16)*(.92+.25*a.luck.z);
    pbr(m,BRICK,a.metres/BRICK_TILE+a.luck.xy,a.along,a.up,1.);
    m.albedo*=1.+.5*patchy+.35*run;
    m.rough=max(m.rough,.72);
    return;
  }
  if(a.family==GRID){
    m.albedo=mix(vec3(.4,.375,.335),vec3(.3,.305,.3),a.luck.w);
    pbr(m,CONCRETE,a.metres/CONCRETE_TILE+a.luck.xy,a.along,a.up,.3);
    // Precast frames meet in the middle of each pier and at the floor line.
    joint=max(band(min(spot.x,cellSize.x-spot.x),.007,h.x),band(spot.y-3.6,.007,h.y));
    tone=hash12(vec2(floor(uv.x*l.count),floor(uv.y))+a.lot)-.5;
    m.albedo*=(1.+.1*tone+.42*run+.32*patchy)*(1.-.6*joint);
    m.rough=clamp(m.rough,.6,.95);
    return;
  }
  if(a.family==STONE||a.family==DECO){
    m.albedo=base*(a.family==DECO?.98:.9);
    pbr(m,LIMESTONE,a.metres/STONE_TILE+a.luck.xy,a.along,a.up,.8);
    joint=ashlar(vec2(uv.x*a.width,uv.y*4.),vec2(a.width/4.,a.family==DECO?1.:.8),h,a.lot,tone);
    m.albedo*=(1.+.17*tone+.38*run+.26*patchy)*(1.-.5*joint);
    m.rough=clamp(m.rough,.55,.95);
    if(a.family==STONE){
      float x=abs(spot.x-.5*cellSize.x)-.5*cellSize.x+l.pier;
      course(m,a,spot.y,l.sill-.17,l.sill,over(.11-x,h.x),h.y);
      // Belt courses divide the shaft every few storeys.
      if(mod(a.level,5.)==2.)course(m,a,spot.y,3.52,3.84,1.,h.y);
    }
    return;
  }
  if(a.family==PIERS){
    bool metal=a.luck.y>.55;
    m.albedo=metal?vec3(.33,.342,.335):mix(vec3(.45,.44,.41),vec3(.37,.375,.365),a.luck.w);
    pbr(m,metal?METAL_PANEL:LIMESTONE,a.metres/(metal?PANEL_TILE:STONE_TILE)+a.luck.xy,a.along,a.up,.7);
    joint=band(fract(uv.y*2.)-.5,.003,h.y*.5);
    tone=hash12(floor(vec2(uv.x*l.count+.5,uv.y*2.+.5))+a.lot)-.5;
    m.albedo*=(1.+.08*tone+.3*run+.2*patchy)*(1.-.6*joint);
    m.rough=metal?clamp(m.rough*.7,.3,.5):clamp(m.rough,.5,.9);
    if(metal)m.f0=.16;
    return;
  }
  // Metal caps of the curtain walls.
  bool bright=a.family==CURTAIN&&a.luck.w>.5;
  m.albedo=bright?vec3(.38,.39,.4):base*.22+.022;
  m.rough=bright?.36:.42;
  m.f0=bright?.2:.07;
  m.albedo*=1.+.2*run;
}

// The strip between two windows of one opening. at: metres from the middle of
// the opening and above the floor.
void spandrel(inout Surface m,Site a,Layout l,vec2 at,vec2 size,vec2 h,float key){
  float run=runoff(a),tone=hash12(vec2(key,a.level+.5))-.5;
  // The panel starts above this storey's window and ends below the next one.
  float up=at.y>l.head?at.y-l.head:at.y+4.-l.head,high=4.-l.head+l.sill;
  m.f0=.045;
  if(a.family==CURTAIN){
    // Shadow box: the same coated glass in front of a painted sheet.
    m.albedo=(vec3(.02)+.055*glassTint(.6))*(1.+.35*tone);
    m.f0=l.f0;
    m.rough=.05;
    return;
  }
  if(a.family==DECO){
    // Cast panels: chevrons, flutes or a plain frame, one kind per building.
    vec3 metal=mix(vec3(.15,.12,.085),base*.55,step(.5,a.luck.w));
    float detail=1.-smoothstep(.02,.09,h.y),inset=min(min(up,high-up),.5*size.x-abs(at.x))-.09;
    float v=a.luck.y<.45?(up/high)*2.5-abs(at.x)/size.x*2.1:at.x/.17,wave=fract(v);
    float field=over(inset,h.y)*step(a.luck.y,.8),ridge=.5-.5*cos(6.2831853*wave);
    m.albedo=metal*(1.+.14*(ridge-.5)*detail*field-.25*band(inset,.014,h.y)+.5*run);
    m.rough=.46;
    float lean=sin(6.2831853*wave)*detail*field*.13;
    bump(m,a.luck.y<.45?vec2(-sign(at.x)*lean*.6,lean):vec2(lean,0.),a.along,a.up);
    return;
  }
  if(a.family==PIERS){
    m.albedo=mix(vec3(.05,.045,.042),vec3(.075,.085,.09),a.luck.w)*(1.+.3*tone+.4*run);
    m.rough=.24;
    m.f0=.05;
  }else{
    m.albedo=(base*.16+.018)*(1.+.25*tone+.4*run);
    m.rough=.36;
    m.f0=.07;
  }
  // Flat sheets with a turned edge.
  float fold=band(up-.03,.012,h.y)+band(high-up-.03,.012,h.y);
  m.albedo*=1.-.45*min(fold,1.);
}

// Darkens the wall below a window: water leaves the ends of the sill first.
float sillStain(Site a,Layout l,vec2 p,vec2 size,float height,vec2 h){
  float below=height<l.sill?l.sill-height:height>l.head?l.sill+4.-height:9.;
  float x=abs(p.x)/(.5*size.x);
  float ends=exp(-sq((x-.94)*7.))*.8+.35*(1.-smoothstep(.85,1.1,x));
  float grainy=texture(turbulence,vec2(a.metres.x*.6,a.metres.y*.03)).g;
  return ends*exp(-below*.8)*smoothstep(.25,.7,grainy)*(1.-smoothstep(.15,.6,h.x));
}
`
