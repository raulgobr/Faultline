// What is behind the glass: rooms with a floor, a ceiling and furniture,
// blinds and curtains, and the people of the occupant pass. Radiance stays on
// the scale of the street: a lit office is about a fiftieth of a sunlit wall.
export const facadeRoomsGLSL=`
struct Room{
  vec2 key;                  // the same for every window of the room
  float left;                // from the left wall of the room to the left edge of this bay
  float width,depth,height;
  float lit;                 // 0 dark, 1 all lamps on
  vec3 lamp;
};

// Radiance of a white surface in the shade of the street.
vec3 streetShade(){
  vec3 day=mix(mix(vec3(.5,.62,.8),vec3(.42,.34,.3),climate.x),vec3(.6,.65,.7),climate.y);
  return mix(day,vec3(.021,.020,.022),hour.x);
}
// What a pane shows from inside while its storey is not open: the fronts across
// the street with their windows, the road below them and the sky over the roofs.
// hm is half a pixel of the wall in metres.
const float ACROSS=24.;
vec3 acrossStreet(Site a,vec2 hm){
  vec2 at=vec2(dot(w,a.along),w.y)+a.ray.xy/max(a.ray.z,.1)*ACROSS,r=hm*(1.+ACROSS/max(dist,1.));
  float lot=floor(at.x/21.),pick=hash12(vec2(lot,a.lot)),roof=15.+26.*fract(pick*7.3);
  vec2 cell=vec2(2.7+pick,3.7),c=abs(fract(at/cell)-.5)*cell;
  float window=over(.24*cell.x-c.x,r.x)*over(1.05-c.y,r.y)*over(at.y-4.2,r.y);
  vec3 front=mix(vec3(.45,.30,.21),vec3(.50,.45,.38),fract(pick*3.1))*mix(.7,1.,fract(pick*11.7));
  front=mix(front,vec3(.10,.11,.12),window*.85);
  front*=mix(.55,1.,over(at.y-3.6,r.y));
  vec3 seen=mix(front,vec3(.26,.255,.25),over(-at.y-.1,r.y));
  return streetShade()*mix(seen,vec3(1.),over(at.y-roof,r.y));
}
// How likely a room is lit at night. In an office block the floors of the
// cleaners and of the late shift are lit from end to end, the others are dark
// but for a lamp or two. At home everybody decides alone.
float litAtNight(Site a){
  float mood=hash12(vec2(a.lot*3.7,8.1)),floor_=hash12(vec2(a.lot*5.3+.7,a.level));
  if(a.brick)return .30+.36*mood;
  return floor_<.18+.44*mood?.92:.12+.2*mood;
}
Room roomOf(Site a,Layout l){
  Room r;
  float way=floor(dot(a.along.xz,vec2(6.,1.))+.5);
  float column=abs(way)>3.?floor(mod(a.bay,36.)/6.):mod(a.bay,6.);
  if(way<0.)column=5.-column;
  // Offices share an open floor of one to three bays, homes have one.
  float bays=a.brick||a.released?1.:1.+floor(2.99*hash12(vec2(a.lot*7.+way,a.level+.31)));
  float shift=floor(bays*hash12(vec2(a.level,a.lot+way*.7)));
  float group=floor((column+shift+.5)/bays);
  r.key=vec2(a.lot*9.+group+way*.13,a.level);
  r.left=clamp(column+shift-group*bays,0.,bays-1.)*a.width;
  r.width=bays*a.width;
  float dice=hash12(r.key+5.3);
  r.depth=a.brick?4.6:6.5+4.*dice;
  r.height=min(l.head+.14,3.62);
  float evening=max(climate.x,.8*climate.y);
  float chance=a.brick?mix(.14,.55,evening):mix(.52,.86,evening);
  chance=mix(chance,litAtNight(a),nightTime());
  r.lit=step(hash12(r.key+11.7),chance)*(.65+.35*dice);
  if(a.damage>.5||a.released)r.lit=0.;
  else r.lit*=mains(w.xz-N.xz*3.);
  float tone=hash12(r.key+23.1);
  // Lamps matter more as the street gets darker: people switch on the rest.
  r.lamp=(1.+1.5*climate.x+.8*climate.y)*mix(1.,.62,nightTime())*(a.brick?mix(vec3(1.25,.82,.42),vec3(1.1,.95,.74),tone*tone):mix(vec3(1.14,.97,.72),vec3(.95,1.,1.05),smoothstep(.2,.6,tone)));
  return r;
}

vec3 atlas(sampler2D map,float cell,vec2 st,float level){
  vec2 at=(vec2(mod(cell,3.),floor(cell/3.))+clamp(st,.02,.98))/3.;
  return toLinear(textureLod(map,at,level).rgb);
}

// Where a picture taken from the middle of a window shows what the view meets
// in a box behind it: a wall, the floor or the ceiling. back is the distance
// from which it was taken, level the mip level, deep how far into the box.
vec2 pictureAt(Site a,vec2 at,vec2 size,float depth,float back,out float level,out float deep){
  vec3 d=a.ray,reach=max(abs(d),1e-4);
  vec3 t=vec3(d.x>0.?size.x-at.x:at.x,d.y>0.?size.y-at.y:at.y,depth)/reach;
  float far=max(min(t.x,min(t.y,t.z)),0.);
  vec3 p=vec3(at,0.)+d*far;
  float k=back/(p.z+back);
  deep=p.z;
  level=log2(max((dist+far)*tanY*screen.w*2.*k*512./size.x,1.));
  return .5+(p.xy/size-.5)*k;
}

// Follows the view from the glass to the first wall, floor or ceiling. at is
// metres from the left edge of the bay and above the floor.
vec3 roomView(Site a,Layout l,Room r,vec2 at){
  vec3 o=vec3(r.left+at.x,at.y,0.),d=a.ray,reach=max(abs(d),1e-4);
  float photo=step(hash12(r.key+31.7),a.brick?.6:.34);
  if(photo>.5)r.depth=.66*.8*min(r.width,5.6);
  vec3 t=vec3(d.x>0.?r.width-o.x:o.x,d.y>0.?r.height-o.y:o.y,r.depth)/reach;
  float far=max(min(t.x,min(t.y,t.z)),0.);
  vec3 p=o+d*far;
  float pixel=(dist+far)*tanY*screen.w;  // half a pixel in metres where the ray ends
  vec3 day=streetShade()*l.pass*.55;     // on a white surface just inside the window
  vec3 lamps=r.lamp*r.lit*.075;
  float fall=exp(-p.z*.5);
  vec2 dice=hash22(r.key+2.9);
  vec3 c;

  if(photo>.5){
    float level,deep,cell=a.brick?floor(4.99*dice.x):4.+floor(4.99*dice.x);
    if(a.brick&&cell==4.)cell=5.;
    vec2 st=pictureAt(a,o.xy,vec2(r.width,r.height),r.depth,.8*r.width,level,deep);
    if(dice.y<.5)st.x=1.-st.x;
    return atlas(interiors,cell,st,level)*(r.lit*.62*mix(vec3(1.),r.lamp,.4)+day*fall*1.5+.012);
  }
  float corner=min(min(p.x,r.width-p.x),r.depth-p.z);
  float contact=.55+.45*smoothstep(0.,.8,corner);
  if(t.y<=min(t.x,t.z)){
    vec2 q=p.xz;
    float blur=pixel/max(reach.y,.12);
    if(d.y>0.){
      // Suspended ceiling with one of three kinds of lamp.
      float kind=a.brick?9.:hash12(vec2(a.lot,floor(dice.x*1.4))+.7);
      float lamp=kind<.45?share(q.x/2.4-.5,.25,blur/2.4)*share(q.y/2.2-.4,.55,blur/2.2):
        kind<.75?share(q.y/2.4-.35,.06,blur/2.4)*share(q.x/5.2,.94,blur/5.2):
        share(q.x/1.5-.5,.11,blur/1.5)*share(q.y/1.5-.5,.11,blur/1.5);
      if(kind>1.)lamp=over(.24-length(q-vec2(.5*r.width,1.9)),blur);
      float power=kind<.45?.85:kind<.75?2.:2.6;
      float seam=1.-share(q.x/1.2-.5,.985,blur/1.2)*share(q.y/.6-.5,.97,blur/.6);
      c=.72*contact*(1.-.35*seam)*(lamps*.8+day*fall*.45);
      c+=lamp*(r.lamp*r.lit*power+.02);
    }else{
      vec3 carpet=mix(mix(vec3(.05,.055,.065),vec3(.13,.115,.095),dice.x),vec3(.16,.1,.055),a.brick?1.:step(.8,dice.y));
      float tile=hash12(floor(q/.5)+r.key);
      c=carpet*contact*(1.+.25*(tile-.5)*(1.-smoothstep(.08,.3,blur)));
      c*=lamps*1.3+day*fall*1.6;
    }
  }else{
    float along=t.z<t.x?p.x:p.z;
    vec3 paint=mix(vec3(.62,.61,.58),vec3(.5,.52,.54),dice.x);
    if(dice.y>.72)paint=mix(vec3(.12,.16,.2),vec3(.3,.16,.09),dice.x);
    if(a.brick)paint=mix(vec3(.62,.54,.42),vec3(.42,.5,.5),dice.x);
    // Doors, shelves and pictures: darker rectangles at eye level.
    vec2 cell=vec2(along/1.9,p.y);
    float item=hash12(vec2(floor(cell.x),r.key.x*3.1+r.key.y));
    float shape=band(fract(cell.x)-.5,.14+.2*fract(item*7.),pixel/1.9)*
      band(p.y-(item<.45?1.05:1.6),item<.45?1.05:.42,pixel);
    paint=mix(paint,vec3(.09,.075,.06)+.25*fract(item*vec3(13.,17.,19.)),shape*step(item,.7)*.8);
    c=paint*contact*(lamps*(.75+.35*p.y/r.height)+day*fall);
  }
  // Desks along the window, seen from above and as a silhouette.
  if(!a.brick&&hash12(r.key+43.)<.75){
    float down=(.74-o.y)/min(d.y,-1e-3);
    vec3 top=o+d*down;
    float slot=top.x/1.7+dice.x;
    if(d.y<0.&&o.y>.74&&down<far&&top.z>.75&&top.z<1.55){
      float desk=share(slot,.88,pixel/1.7);
      vec3 board=dice.y<.6?vec3(.55,.54,.52):vec3(.28,.16,.08);
      float paper=step(.7,hash12(floor(vec2(top.x*4.,top.z*3.4))+r.key));
      c=mix(c,mix(board,vec3(.7),paper*.7)*(day*.75+lamps),desk);
    }
    float near=1.15/reach.z;
    vec3 q=o+d*near;
    if(near<far&&q.y<1.32&&q.y>0.){
      float s=q.x/1.7+dice.x,own=hash12(vec2(floor(s+.5),r.key.x));
      float screenShape=band(q.y-1.08,.18,pixel)*share(s-.1*own,.33,pixel/1.7);
      float chair=band(q.y-.55,.43,pixel)*share(s+.3,.28,pixel/1.7);
      c=mix(c,vec3(.02,.022,.026)*(day+lamps),max(screenShape,chair*.9)*step(.25,own));
    }
  }
  return c;
}

// People and desks near the window were drawn by the occupant pass with their
// room number in the low bits.
vec4 occupantHere(){
  uvec4 data=uvec4(texelFetch(officeView,ivec2(gl_FragCoord.xy),0)*255.+.5);
  uint number=data.a+((data.r&7u)<<8u)+((data.g&7u)<<11u);
  float weight=number==uint(tint.a+.5)?float(data.b&7u)/7.:0.;
  return vec4(toLinear(vec3(data.rgb>>3u)/31.),weight);
}

// Cloth, slats and whatever stands on the window sill: the share of the view
// they cover, and what a lamp among them gives off.
struct Cover{float amount;vec3 albedo;vec3 glow;};

// Laid over what is there already.
void hang(inout Cover c,float part,vec3 colour){
  float all=part+c.amount*(1.-part);
  c.albedo=mix(c.albedo,colour,part/max(all,1e-3));
  c.amount=all;
}
// A pot with a plant. q: metres from the middle of its foot.
void potted(inout Cover c,vec2 q,float wild,vec2 h){
  float px=max(h.x,h.y),r=length((q-vec2(0.,.33))/vec2(1.15,1.)),turn=atan(q.x,q.y-.2);
  float leaves=over(.20+.05*wild+.055*sin(turn*7.+wild*20.)-r,px);
  hang(c,leaves,mix(vec3(.05,.10,.028),vec3(.13,.20,.05),.5+.5*sin(turn*7.+wild*20.+1.4)));
  hang(c,over(.10-abs(q.x)-.15*(.16-q.y),h.x)*over(.17-q.y,h.y),wild<.5?vec3(.42,.17,.09):vec3(.55,.54,.50));
}
// at: metres in the bay and above the floor. inside: -1 to 1 across the
// opening. half_: metres from its middle to its frame.
Cover homeCover(Layout l,Room r,vec2 at,float inside,float half_,vec2 own,vec2 h){
  float tenant=hash12(r.key+71.3),wild=hash12(own+8.8),part=hash12(own+3.3),height=l.head-l.sill,x=inside*half_;
  Cover c=Cover(0.,vec3(.5),vec3(0.));
  float base_=l.sill+l.frame,thing=hash12(own+27.4);
  if(thing<.24)potted(c,vec2(x-(part-.5)*half_,at.y-base_),wild,h);
  else if(thing<.36){
    // A lamp with a paper shade. It burns while the room is lit.
    vec2 q=vec2(x-(part-.5)*half_,at.y-base_);
    float shade=over(.15-.25*(q.y-.28)-abs(q.x),h.x)*over(.11-abs(q.y-.32),h.y);
    hang(c,shade,vec3(.66,.58,.42));
    c.glow=vec3(1.,.62,.26)*shade*r.lit*.5;
  }
  // A net curtain, a roller blind or slats. A flat has one kind, and pulls it
  // to another height in every window.
  float kind=fract(tenant*9.7),drop=kind<.26?0.:.08+.86*wild*wild;
  if(kind<.26&&tenant<.7)hang(c,.52+.10*sin(x*37.)*resolved(.17,2.*h.x),vec3(.78,.78,.75));
  float edge=at.y-(l.head-drop*height),shade=over(edge,h.y);
  vec3 blind=kind<.55?vec3(.78,.75,.66):kind<.68?vec3(.40,.42,.31):vec3(.72,.72,.70);
  if(kind>.68)blind*=1.-.5*resolved(.05,2.*h.y)*smoothstep(.45,1.,fract(at.y/.05));
  hang(c,shade,blind*(1.-.4*band(edge-.03,.022,h.y)));
  // Curtains to the left and the right, drawn or not.
  float open=tenant<.24?1.3:.38+.62*part;
  vec3 cloth=tenant<.40?vec3(.74,.70,.62):tenant<.52?vec3(.60,.47,.27):tenant<.63?vec3(.42,.17,.11):
    tenant<.74?vec3(.20,.27,.36):tenant<.84?vec3(.33,.39,.27):vec3(.68,.63,.54);
  hang(c,over((abs(inside)-open)*half_,h.x),cloth*(.80+.24*sin(x*50.+7.*wild)*resolved(.126,2.*h.x)));
  return c;
}
Cover officeCover(Site a,Layout l,Room r,vec2 at,float x,float half_,vec2 own,vec2 h){
  // Everyone in a room pulls the blinds to about the same height, a few do not.
  float tenant=hash12(r.key+71.3),wild=hash12(own+8.8),height=l.head-l.sill,thing=hash12(own+27.4);
  Cover c=Cover(0.,vec3(.5),vec3(0.));
  float foot=at.y-l.sill-l.frame,place=(fract(wild*7.)-.5)*half_;
  if(thing<.10)potted(c,vec2(x-place,foot),wild,h);
  else if(thing<.28){
    // Files, boxes and papers against the glass.
    float pile=.10+.26*hash12(vec2(floor(x/.17),own.x+own.y*3.));
    hang(c,over(pile-foot,h.y)*over(.34-abs(x-place),h.x),mix(vec3(.50,.40,.26),vec3(.66),step(.5,fract(pile*31.))));
  }
  float drop=tenant<.30?0.:.08+.66*hash12(r.key+83.)+.12*(wild-.5);
  if(wild>.92)drop=.97;
  if(wild<.07)drop=.45;
  float edge=at.y-(l.head-drop*height),shade=over(edge,h.y);
  vec3 fabric=mix(vec3(.74,.73,.69),vec3(.52,.53,.54),a.luck.w)*(.82+.30*hash12(r.key+19.));
  float cover=1.;
  if(a.luck.w>.42){
    // Slats. Turned half open they let half of the room through.
    float turned_=fract(tenant*5.3)<.45?.5:.06,slat=fract(at.y/.05);
    fabric*=1.-.42*resolved(.05,2.*h.y)*smoothstep(.5,1.,slat);
    cover=mix(1.-turned_,step(turned_,slat),resolved(.05,2.*h.y));
  }else if(a.luck.w<.14){
    fabric*=1.-.30*resolved(.13,2.*h.x)*smoothstep(.55,1.,fract(x/.13));
  }else cover=.88;
  hang(c,shade*cover,fabric*(1.-.45*band(edge-.025,.02,h.y)));
  return c;
}
Cover windowCover(Site a,Layout l,Room r,vec2 at,vec2 inside,vec2 own,vec2 h){
  float half_=.5*a.width/l.count-l.pier;
  if(a.brick)return homeCover(l,r,at,inside.x,half_,own,h);
  return officeCover(a,l,r,at,inside.x*half_,half_,own,h);
}
`
