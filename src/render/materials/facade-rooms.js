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
      if(kind>1.)lamp=0.;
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

// Cloth or slats behind the glass: the share of the view they cover.
struct Cover{float amount;vec3 albedo;};

Cover windowCover(Site a,Layout l,Room r,vec2 at,vec2 inside,vec2 own,vec2 h){
  // at: metres in the bay and above the floor. inside: -1 to 1 across the opening.
  float tenant=hash12(r.key+71.3),height=l.head-l.sill;
  Cover c;
  float wild=hash12(own+8.8),drop;
  if(a.brick){
    float open=.45+.5*hash12(own+3.3);
    float drape=over((abs(inside.x)-open)*.5*(a.width/l.count-2.*l.pier),h.x);
    float fold=.75+.25*sin(inside.x*46.+7.*wild)*(1.-smoothstep(.01,.05,h.x));
    drop=tenant<.35?0.:.12+.5*wild;
    float shade=over(at.y-(l.head-drop*height),h.y);
    vec3 cloth=mix(mix(vec3(.62,.57,.48),vec3(.5,.36,.24),step(.62,wild)),vec3(.34,.38,.4),step(.86,wild));
    c.amount=max(drape*step(.28,tenant),shade);
    c.albedo=mix(cloth*fold,vec3(.68,.64,.55),shade);
    return c;
  }
  // Everyone in a room pulls the blinds to about the same height, a few do not.
  drop=tenant<.36?0.:.1+.62*hash12(r.key+83.)+.09*(wild-.5);
  if(wild>.93)drop=.97;
  if(wild<.06)drop=.45;
  c.amount=over(at.y-(l.head-drop*height),h.y);
  vec3 fabric=mix(vec3(.62,.61,.57),vec3(.46,.47,.47),a.luck.w);
  float slats=a.luck.w>.45?1.:0.;
  float detail=1.-smoothstep(.003,.009,h.y);
  float slat=fract(at.y/.05);
  c.albedo=fabric*(1.-slats*detail*.45*smoothstep(.55,1.,slat));
  c.amount*=1.-.14*slats;
  return c;
}
`
