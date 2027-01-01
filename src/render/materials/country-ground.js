import {FIELDS} from '../../game/terrain.js'
import {LOTS} from '../../game/country-cover-field.js'
import {WATER} from '../../game/world.js'

// What the open country is made of: rock, scree, grass, forest floor, fields, sand,
// snow and what a fire leaves. Photographs of the shared library, each divided by
// its own mean, give the grain close by; broad noise gives the patches that one
// sees from the city. Needs materialUniforms, layingGLSL and `w`, `N`, `dist`.
const number=x=>Number.isInteger(x)?x+'.':String(x)
const box=f=>`vec4(${[f.left,f.top,f.right,f.bottom].map(number).join(',')})`
// Seen from so far away that the single plants are no longer drawn. Rows follow the
// longer side of the whole field: plus 1 from west to east, half of that for stubble.
const SEEN={wheat:[.33,.24,.09],maize:[.06,.095,.025],sunflower:[.20,.19,.03],cabbage:[.11,.14,.09],stubble:[.25,.19,.085]}
function crop(lot){
  const x=(lot.left+lot.right)/2,z=(lot.top+lot.bottom)/2,f=FIELDS.find(a=>x>a.left&&x<a.right&&z>a.top&&z<a.bottom)??lot
  const way=lot.turn??f.right-f.left>f.bottom-f.top?1:-1
  return `vec4(${[...SEEN[lot.crop]??SEEN.stubble,lot.crop==='stubble'?way*.5:way].map(number).join(',')})`
}

export const countryGround=`
// One kind of ground at this place. bend tilts the normal.
struct Earth{vec3 albedo,bend;float rough,ao;};
vec4 across;   // how far the place moves from pixel to pixel, taken before any branch
vec3 stepX,stepY;
Grain flatly(int layer,vec2 p,float metres){return still(layer,p,metres,across);}
// The same photograph at two sizes and turned: neither shows where it repeats.
Grain twice(int layer,vec2 p,float metres,float share){
  Grain a=flatly(layer,p,metres);
  mat2 turned=mat2(.819,.574,-.574,.819);
  vec4 d=vec4(turned*across.xy,turned*across.zw);
  Grain b=still(layer,turned*p+31.7,metres*3.7,d);
  b.slope=b.slope*turned;
  return Grain(mix(a.tone,b.tone,share)*mix(1.,luma(b.tone),.55*(1.-share)),mix(a.slope,b.slope,share)+b.slope*.35*(1.-share),mix(a.rough,b.rough,share));
}
Earth earthOf(vec3 tone,Grain g,float strength,float depth){
  return Earth(tone*mix(vec3(1.),g.tone,strength),(EAST*g.slope.x+SOUTH*g.slope.y)*depth,.6+.4*g.rough,clamp(.4+.6*luma(g.tone),.3,1.));
}
// A photograph on a steep face, from the two or three sides that it turns to.
struct Cliff{vec3 tone,bend;};
Cliff onFace(int layer,vec3 p,float metres,vec3 side){
  Cliff c=Cliff(vec3(0.),vec3(0.));
  vec3 even=1./max(pbrMean[layer].rgb,vec3(.01));
  vec3 q=p/metres,a=stepX/metres,b=stepY/metres;
  float slice=float(layer);
  if(side.x>.02){
    vec4 t=textureGrad(pbrDetail,vec3(q.z,-q.y,slice),vec2(a.z,-a.y),vec2(b.z,-b.y));
    c.tone+=side.x*textureGrad(pbrColor,vec3(q.z,-q.y,slice),vec2(a.z,-a.y),vec2(b.z,-b.y)).rgb;
    c.bend+=side.x*vec3(0.,t.g*2.-1.,t.r*2.-1.);
  }
  if(side.y>.02){
    vec4 t=textureGrad(pbrDetail,vec3(q.xz,slice),a.xz,b.xz);
    c.tone+=side.y*textureGrad(pbrColor,vec3(q.xz,slice),a.xz,b.xz).rgb;
    c.bend+=side.y*vec3(t.r*2.-1.,0.,1.-t.g*2.);
  }
  if(side.z>.02){
    vec4 t=textureGrad(pbrDetail,vec3(q.x,-q.y,slice),vec2(a.x,-a.y),vec2(b.x,-b.y));
    c.tone+=side.z*textureGrad(pbrColor,vec3(q.x,-q.y,slice),vec2(a.x,-a.y),vec2(b.x,-b.y)).rgb;
    c.bend+=side.z*vec3(t.r*2.-1.,t.g*2.-1.,0.);
  }
  c.tone*=even;
  return c;
}
// Broken rock: every plate has its own tilt and its own grey, and a fissure runs
// where it meets the next. gap grows from 0 at the fissure, dice belong to the plate.
struct Plates{float gap;vec3 dice;};
Plates plates(vec2 p){
  vec2 cell=floor(p),f=p-cell,own=vec2(0.);
  float first=9.,second=9.;
  for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){
    vec2 o=vec2(i,j),c=o+.08+.84*hash22(cell+o)-f;
    float d=dot(c,c);
    if(d<first){second=first;first=d;own=cell+o;}
    else if(d<second)second=d;
  }
  return Plates(sqrt(second)-sqrt(first),hash32(own+.5));
}
// Share of a pixel of px metres that a crack covers, wide metres across.
float crack(float gap,float wide,float size,float px){
  float soft=max(px/size,.02),half_=.5*wide/size;
  return (1.-smoothstep(half_,half_+soft,gap))*min(1.,wide/max(px,.001));
}
// A wall breaks along its beds and across them. Every bed has a thickness of its own,
// every block its own length, tilt and grey, and only some of the joints stand open.
struct Block{vec3 dice;vec2 side;float foot,head,open,shelf;};
float uneven(float i,float salt){return i+.7*(hash12(vec2(i,salt))-.5);}
Block blockAt(vec2 p){
  float row=floor(p.y);
  row+=p.y<uneven(row,3.7)?-1.:p.y>uneven(row+1.,3.7)?1.:0.;
  float foot=uneven(row,3.7),long_=.55+1.5*hash12(vec2(row,9.1));
  float x=p.x/long_+31.*hash12(vec2(row,1.9))+(hash12(vec2(row,5.3))-.5)*.9*(p.y-foot),c=floor(x),salt=row+.31;
  c+=x<uneven(c,salt)?-1.:x>uneven(c+1.,salt)?1.:0.;
  vec3 dice=hash32(vec2(c,row)+.5);
  vec2 side=vec2(x-uneven(c,salt),uneven(c+1.,salt)-x)*long_;
  float shelf=smoothstep(.42,.80,hash12(vec2(row,7.7)));
  return Block(dice,side,p.y-foot,uneven(row+1.,3.7)-p.y,side.x<side.y?dice.y:hash32(vec2(c+1.,row)+.5).y,shelf);
}
// How a block turns to the light: its own tilt, a worn upper edge and the undercut
// at its foot. A is the way along the wall, size its measure in metres.
vec3 relief(Block b,vec3 A,vec2 size,float px){
  vec2 worn=max(vec2(px),size*vec2(.10,.16))/size;
  float top=(1.-smoothstep(0.,worn.y,b.head))*(.35+.65*b.shelf),low=1.-smoothstep(0.,worn.y*.8,b.foot);
  float l=1.-smoothstep(0.,worn.x,b.side.x),r=1.-smoothstep(0.,worn.x,b.side.y);
  return A*((b.dice.x-.5)*.95+(r-l)*.55)+vec3(0.,(b.dice.y-.5)*.55+top*.95-low*.75,0.);
}
float joints(Block b,vec2 size,float wide,float px,float broken){
  float under=crack(b.foot,wide*1.3,size.y,px)*smoothstep(.30,.55,b.dice.z*.5+broken*.5);
  float upright=crack(min(b.side.x,b.side.y),wide,size.x,px)*smoothstep(.45,.75,b.open);
  return max(under,upright);
}
// Out of what the mountains are made. ledge is where snow and grass find a hold.
Earth rock(vec4 broad,vec4 mid,vec4 fine,out float cleft,out float ledge){
  vec3 k=abs(N);
  float px=max(length(stepX),length(stepY)),wall=1.-smoothstep(.60,.80,N.y),far=smoothstep(60.,420.,dist);
  bool east=k.x>k.z;
  vec3 A=east?SOUTH:EAST;
  vec2 q=east?w.zy:w.xy;
  // Beds are not level, and no joint is quite straight.
  q.y+=q.x*.09+(broad.g-.5)*16.+(mid.r-.5)*3.;
  q+=(mid.ba-.5)*1.5+(fine.rb-.5)*.3;
  const vec2 CLIFF=vec2(17.,7.5),BLOCK=vec2(3.6,1.5),CHIP=vec2(.80,.36);
  float sa=1.-smoothstep(3.,11.,px),sb=1.-smoothstep(.5,2.,px),sc=(1.-smoothstep(.08,.30,px))*(1.-far);
  float level=w.y+w.x*.06-w.z*.045+(broad.g-.5)*46.+(mid.r-.5)*9.;
  vec4 bed=textureLod(turbulence,vec2(level*.0125,.37),1.);
  vec3 tone=mix(vec3(.118,.119,.121),vec3(.186,.183,.176),smoothstep(.34,.66,bed.r*.6+broad.r*.4));
  tone=mix(tone,vec3(.150,.132,.112),smoothstep(.58,.76,bed.g*.5+broad.b*.5)*.55)*(.80+.40*mid.b);
  Earth e;
  e.bend=vec3(0.);
  e.ao=1.;
  cleft=0.;
  ledge=0.;
  if(wall>.01){
    Block a=blockAt(q/CLIFF),b=blockAt(q/BLOCK+3.7);
    e.bend=(relief(a,A,CLIFF,px)*.85*sa+relief(b,A,BLOCK,px)*.75*sb)*wall;
    tone*=mix(1.,mix(1.,.72+.56*a.dice.z,sa)*mix(1.,.80+.40*b.dice.z,sb),wall);
    cleft=max(joints(a,CLIFF,.34,px,fine.a),joints(b,BLOCK,.09,px,mid.g))*wall;
    ledge=max((1.-smoothstep(.02,.04+.34*a.shelf,a.head))*a.shelf*sa,(1.-smoothstep(.04,.06+.3*b.shelf,b.head))*b.shelf*sb*step(.4,b.dice.x))*wall;
    if(sc>.01){
      Block c=blockAt(q/CHIP+8.1);
      e.bend+=relief(c,A,CHIP,px)*.5*sc*wall;
      tone*=mix(1.,.86+.28*c.dice.z,sc*wall);
      cleft=max(cleft,joints(c,CHIP,.018,px,fine.g)*.8*sc*wall);
    }
  }
  if(wall<.99){
    // What lies flat has been worn round and split by the frost.
    Plates a=plates((w.xz+(mid.rb-.5)*3.+(fine.rb-.5)*.5)/3.1);
    float level_=1.-wall;
    e.bend+=(EAST*(a.dice.x-.5)+SOUTH*(a.dice.y-.5))*.6*sb*level_;
    tone*=mix(1.,.82+.36*a.dice.z,sb*level_);
    cleft=max(cleft,crack(a.gap,.07,3.1,px)*smoothstep(.45,.62,fine.g*.5+mid.a*.5)*level_);
  }
  vec3 side=max(k-.22,0.);
  side*=side;
  side/=side.x+side.y+side.z;
  Cliff blocks=onFace(RUBBLE,w*.94+7.1,13.,side);
  tone*=mix(vec3(1.),blocks.tone,.5+.25*far);
  e.bend+=blocks.bend*mix(.6,1.1,far);
  if(far<1.){
    Cliff small=onFace(CONCRETE_ROUGH,w+5.3,1.5,side),close=onFace(RUBBLE,w+3.3,2.7,side);
    tone*=mix(vec3(1.),small.tone*mix(vec3(1.),close.tone,.45),(1.-far)*.8);
    e.bend+=(small.bend*.6+close.bend*.5)*(1.-far);
    e.ao*=mix(1.,clamp(.45+.55*luma(close.tone),.4,1.),1.-far);
  }
  // Water stains a wall from above, lichen sits on what the sun reaches.
  float stain=textureLod(turbulence,vec2((w.x+w.z)*.021,w.y*.0031),dist*.0011).b;
  tone*=1.-.42*wall*smoothstep(.52,.72,stain);
  float lichen=smoothstep(.56,.68,mid.g*.5+fine.g*.5)*(1.-.75*wall);
  tone=mix(tone,mix(vec3(.190,.195,.150),vec3(.235,.145,.050),step(.62,fine.r)),lichen*.45*smoothstep(.45,.6,texture(turbulence,w.xz*1.3+w.y).g));
  // Fine gravel has come to rest in the hollows of level ground.
  float rest=(1.-wall)*smoothstep(.46,.58,mid.a*.6+fine.a*.25+cleft*.3);
  if(rest>.01&&far<1.){
    Grain g=twice(GRAVEL,w.xz,1.25,.3);
    tone=mix(tone,vec3(.165,.158,.146)*g.tone,rest);
    e.bend=mix(e.bend,EAST*g.slope.x+SOUTH*g.slope.y,rest);
    cleft*=1.-rest;
  }
  e.albedo=tone*(1.-.72*cleft);
  e.ao*=1.-.5*cleft;
  e.rough=.9;
  return e;
}
Earth scree(vec4 broad,vec4 mid){
  // Coarse blocks at the foot of a fan, fine chippings near its top.
  float coarse=smoothstep(.40,.62,mid.b*.6+broad.r*.4);
  Grain blocks=twice(RUBBLE,w.xz,5.6,.38),chips=twice(GRAVEL,w.xz,1.7,.3);
  vec3 tone=mix(vec3(.176,.166,.150),vec3(.215,.198,.172),broad.b)*(.84+.32*mid.a);
  Earth a=earthOf(tone,chips,1.,1.),b=earthOf(tone*1.04,blocks,1.15,1.5);
  return Earth(mix(a.albedo,b.albedo,coarse),mix(a.bend,b.bend,coarse),.93,mix(a.ao,b.ao,coarse));
}
Earth meadow(vec4 broad,vec4 mid,vec4 fine,float height,float hollow){
  // Lush in the hollows, bleached on the crests and with the height.
  float dry=smoothstep(.36,.66,broad.r*.44+mid.g*.32+fine.r*.12+height*.0011-hollow*.22);
  vec3 tone=mix(vec3(.050,.082,.019),vec3(.124,.115,.048),dry);
  // Heath and bracken take whole slopes, in patches that one sees from the city.
  float wild=smoothstep(12.,34.,height);
  float heath=smoothstep(.50,.60,broad.a*.62+mid.r*.28+fine.g*.10+min(height*.0006,.07))*wild,fern=smoothstep(.55,.64,broad.b*.66+mid.a*.34)*(.25+.75*wild);
  tone=mix(tone,mix(vec3(.064,.047,.031),vec3(.088,.055,.046),smoothstep(.4,.6,mid.b)),heath*.78);
  tone=mix(tone,mix(vec3(.128,.072,.026),vec3(.096,.086,.026),mid.g),fern*(1.-heath)*.6);
  tone*=(.74+.52*fine.g)*(.80+.40*mid.a);
  Grain g=twice(GRASS,w.xz,1.4,.22);
  Earth e=earthOf(tone,g,1.,1.15);
  // Tussocks and low shrubs: knee-high waves that the photograph does not have.
  e.bend+=(EAST*(fine.b-.5)+SOUTH*(fine.a-.5))*(.9+.9*heath)*(1.-smoothstep(60.,320.,dist));
  e.rough=.9;
  return e;
}
Earth woodland(vec4 broad,vec4 mid,vec4 fine){
  Grain leaves=twice(LITTER,w.xz,1.26,.15),earth=flatly(SOIL,w.xz,1.3);
  vec3 needles=mix(vec3(.052,.040,.025),vec3(.040,.044,.020),smoothstep(25.,160.,dist)*.8)*mix(vec3(1.),mix(vec3(luma(leaves.tone)),leaves.tone,.4),.95);
  Earth e=Earth(needles,(EAST*leaves.slope.x+SOUTH*leaves.slope.y)*1.1,.9,clamp(.35+.6*luma(leaves.tone),.3,1.));
  float bare=smoothstep(.60,.72,mid.b*.6+fine.r*.4),moss=smoothstep(.44,.58,mid.r*.58+fine.g*.42);
  e.albedo=mix(e.albedo,vec3(.062,.046,.031)*earth.tone,bare*.6);
  e.bend=mix(e.bend,EAST*earth.slope.x+SOUTH*earth.slope.y,bare*.7);
  Grain tuft=flatly(GRASS,w.xz,.8);
  e.albedo=mix(e.albedo,vec3(.036,.056,.013)*mix(vec3(1.),tuft.tone,.8)*(.75+.5*fine.b),moss*.85);
  // From far away one sees the crowns and the dark between them, not the floor.
  float crowns=smoothstep(420.,1300.,dist);
  vec4 heads=texture(turbulence,w.xz*.031);
  e.albedo=mix(e.albedo,mix(vec3(.010,.016,.008),vec3(.040,.056,.020),smoothstep(.34,.66,heads.g*.6+heads.b*.4))*(.75+.5*broad.g),crowns);
  e.bend+=(EAST*(heads.b-.5)+SOUTH*(heads.a-.5))*2.4*crowns;
  return e;
}
const vec4 LOT[${LOTS.length}]=vec4[${LOTS.length}](${LOTS.map(box).join(',')});
const vec4 CROP[${LOTS.length}]=vec4[${LOTS.length}](${LOTS.map(crop).join(',')});   // mean colour, 1 when its rows run west to east
// The plots of country-cover-field.js, whose plants end some way from the eye: from
// there on the ground takes their colour. Strips of grass lie between them.
Earth field(vec4 broad,vec4 mid,vec4 fine,float height,float hollow){
  int n=-1;
  vec2 p=w.xz+(fine.rg-.5)*1.6;
  for(int i=0;i<${LOTS.length};i++)if(p.x>LOT[i].x&&p.x<LOT[i].z&&p.y>LOT[i].y&&p.y<LOT[i].w)n=i;
  if(n<0)return meadow(broad,mid,fine,height,hollow);
  vec4 crop=CROP[n];
  bool wide=crop.a>0.,stubble=crop.a*crop.a<.5;
  float along=wide?w.x:w.z,off=wide?w.z:w.x,px=length(wide?across.yw:across.xz);
  Grain clods=twice(SOIL,w.xz,1.5,.3);
  vec3 soil=vec3(.098,.070,.046)*(.8+.4*broad.g),aside=wide?SOUTH:EAST;
  Earth e=earthOf(soil,clods,1.1,1.5);
  float seen=1.-smoothstep(.25,.6,px),row=cos(off*8.378);
  vec4 stalks=texture(turbulence,vec2(along*.9,off*2.7));
  float cover=mix(.72,smoothstep(-.2,.5,row+(stalks.g-.5)*1.6),seen)*(.75+.5*mid.g);
  cover=clamp(stubble?cover:mix(0.,.35+.75*cover,smoothstep(16.,48.,dist)),0.,1.);
  e.albedo=mix(e.albedo*(1.+.22*row*seen),crop.rgb*(.62+.76*stalks.b)*(.82+.36*mid.r),cover);
  e.bend+=aside*sin(off*8.378)*(.55-.25*cover)*seen;
  e.ao*=1.-.35*seen*(.5-.5*row);
  // Where the tractor drives, every eighteen metres.
  float rut=abs(abs(fract(off/18.)-.5)*18.-.9);
  float track=(1.-smoothstep(.22,.22+max(px,.12),rut))*min(1.,.5/max(px,.01));
  e.albedo=mix(e.albedo,soil*.8,track*.7);
  e.rough=.93;
  return e;
}
// Sand with ripples and pebbles, dark and smooth where the last wave has been.
Earth sand(vec4 mid,vec4 fine){
  Grain grit=flatly(CONCRETE_ROUGH,w.xz,.62),stones=twice(GRAVEL,w.xz,1.5,.35);
  float inland=smoothstep(-930.,-1010.,w.z),pebbles=smoothstep(.50-.20*inland,.66-.16*inland,mid.g*.62+fine.r*.38);
  float above=w.y+${-WATER}+(mid.b-.5)*.5,wet=1.-smoothstep(.10,.62,above);
  vec3 tone=mix(vec3(.300,.245,.165),vec3(.235,.200,.150),mid.r)*mix(vec3(1.),grit.tone,.35);
  tone=mix(tone,vec3(.150,.132,.102)*mix(vec3(1.),grit.tone,.5),inland*.8);
  Earth e=Earth(tone,(EAST*grit.slope.x+SOUTH*grit.slope.y)*.3,.95,1.);
  float ripple=sin(above*46.+fine.g*9.);
  e.bend+=(EAST*N.x+SOUTH*N.z)*ripple*2.*(1.-smoothstep(12.,45.,dist));
  Earth p=earthOf(vec3(.185,.172,.150),stones,1.1,1.2);
  e.albedo=mix(e.albedo,p.albedo,pebbles);
  e.bend=mix(e.bend,p.bend,pebbles);
  e.ao=mix(1.,p.ao,pebbles);
  // The line of weed and driftwood that a storm has left.
  float line=1.-smoothstep(.05,.22,abs(above-1.05-(fine.b-.5)*.5));
  e.albedo=mix(e.albedo,vec3(.045,.036,.024)*(.6+.8*fine.a),line*smoothstep(.45,.6,mid.a));
  e.albedo*=mix(1.,.46,wet);
  e.rough=mix(e.rough,.22,wet*.9);
  e.bend*=1.-.7*wet;
  // The last wave runs up the sand and leaves its foam behind.
  float swash=.11+.08*sin(time*.62+mid.r*21.+w.x*.031)+.05*(fine.r-.5);
  float foam=smoothstep(-.30,-.05,above)*smoothstep(swash+.035,swash-.01,above)*smoothstep(.36,.60,fine.b*.55+mid.g*.45);
  foam*=1.-.85*inland;                // a lake has no surf
  e.albedo=mix(e.albedo,vec3(.56,.59,.58),foam*.75);
  e.rough=mix(e.rough,.7,foam);
  return e;
}
Earth trail(vec4 mid,vec4 fine){
  Grain soil=twice(SOIL,w.xz,1.3,.25),grit=flatly(GRAVEL,w.xz,1.);
  Earth a=earthOf(vec3(.158,.126,.088)*(.8+.4*fine.g),soil,1.,.8),b=earthOf(vec3(.205,.185,.155),grit,1.,1.);
  float k=smoothstep(.42,.62,mid.a*.5+fine.r*.5);
  return Earth(mix(a.albedo,b.albedo,k),mix(a.bend,b.bend,k),.94,mix(a.ao,b.ao,k));
}
// Round wet stones on both sides of a stream.
Earth banks(vec4 mid,vec4 fine){
  Grain stones=twice(GRAVEL,w.xz,1.9,.3);
  Earth e=earthOf(mix(vec3(.088,.083,.073),vec3(.070,.078,.050),smoothstep(.45,.6,mid.b)),stones,1.1,1.5);
  e.rough=.45;
  return e;
}
// A stream over its stones: dark and clear where it is level, white where it falls.
// off is the way to its middle, fall the metres that it goes down on every metre.
Earth runningWater(vec4 fine,float off,float fall){
  float white=smoothstep(.10,.45,fall);
  // Its height tells how far down it is, the same on both sides of every bend. One speed
  // for all of it: two that meet would tear the pattern apart after some minutes.
  float down=w.y*-2.1-time*2.8;
  vec4 a=textureGrad(turbulence,vec2(off*.37,down*.15),vec2(across.x*.37,stepX.y*.31),vec2(across.z*.37,stepY.y*.31));
  vec4 b=textureGrad(turbulence,vec2(off*1.1+.4,down*.43),vec2(across.x*1.1,stepX.y*.9),vec2(across.z*1.1,stepY.y*.9));
  vec4 ripple=texture(turbulence,w.xz*.47+vec2(time*.045,.3)),cross_=texture(turbulence,w.zx*.39-vec2(.1,time*.05));
  float foam=smoothstep(.34,.56,a.r*.55+b.g*.45)*white+.5*smoothstep(.62,.74,(ripple.g+cross_.r)*.5)*(1.-white);
  Grain bed=twice(GRAVEL,w.xz+(ripple.rb-.5)*.16,1.7,.3);
  Earth e;
  e.albedo=mix(vec3(.030,.036,.029)*(.35+.65*luma(bed.tone)),vec3(.60,.65,.67),foam);
  e.bend=EAST*(mix(ripple.r+cross_.b,b.r*2.,white)-1.)*.3+SOUTH*(mix(ripple.b+cross_.g,b.b*2.,white)-1.)*.3;
  e.rough=mix(.10,.55,foam);
  e.ao=1.;
  return e;
}
// Prints of boots, one in every square of forty centimetres, each turned its own way:
// how the rim leans, and how deep the place lies.
vec3 soles(vec2 p){
  vec2 cell=floor(p/.4),f=p-(cell+.5)*.4;
  vec3 dice=hash32(cell+.5);
  vec2 way=vec2(cos(dice.z*6.283),sin(dice.z*6.283));
  f-=(dice.xy-.5)*.14;
  vec2 q=vec2(dot(f,way),dot(f,vec2(-way.y,way.x)))/vec2(.145,.056);
  float r=max(length(q),.001),rim=smoothstep(.62,.95,r)*(1.-smoothstep(1.05,1.5,r));
  vec2 out_=normalize(q/vec2(.145,.056));
  return vec3(-(way*out_.x+vec2(-way.y,way.x)*out_.y)*rim*.9,1.-smoothstep(.8,1.05,r));
}
Earth snowfield(vec4 broad,vec4 mid,vec4 fine,float trodden){
  // The wind has blown it into drifts, and has cut the crust of their backs into
  // ridges across its way. Hollows are blue with the light of the sky.
  float px=max(length(stepX),length(stepY)),close=1.-smoothstep(3.,14.,dist);
  const vec2 LEE=vec2(.82,-.57);         // the side away from the wind, and from the sun of the day
  vec2 q=vec2(dot(w.xz,LEE),dot(w.xz,vec2(.57,.82)));
  float bare=smoothstep(.40,.56,mid.r*.62+fine.g*.38);
  float ridge=fract(q.x*.92+mid.b*2.1+fine.g*.9+sin(q.y*1.3+mid.a*9.)*.10),small=fract(q.x*3.1+fine.r*2.+mid.g*5.+sin(q.y*3.7)*.10);
  float sr=bare*(1.-smoothstep(.10,.45,px)),ss=(1.-bare*.7)*(1.-smoothstep(.035,.13,px)),sd=1.-smoothstep(.7,2.4,px);
  // Each ridge is a tongue some metres long, not a line from horizon to horizon.
  float tongue=smoothstep(.44,.60,texture(turbulence,vec2(q.x*.115,q.y*.037)).b);
  float lee=smoothstep(.58,.74,ridge)*(1.-smoothstep(.88,1.,ridge))*sr*tongue,low=smoothstep(.60,.75,small)*(1.-smoothstep(.85,1.,small))*ss;
  float drift=q.x*1.35+mid.g*11.+sin(q.y*.37+mid.r*7.)*1.3;
  vec4 crust=texture(turbulence,w.xz*2.9);
  Earth e;
  float pale=clamp(.56+.24*sin(drift)*sd+(mid.r-.5)*.8+(fine.g-.5)*.5-.20*lee-.10*low,0.,1.);
  e.albedo=mix(vec3(.395,.470,.575),vec3(.675,.695,.715),pale);
  e.bend=(EAST*(mid.b-.5)+SOUTH*(mid.a-.5))*.55+(EAST*(fine.b-.5)+SOUTH*(fine.a-.5))*.42*(1.-smoothstep(60.,260.,dist));
  e.bend+=(EAST*LEE.x+SOUTH*LEE.y)*(.46*lee-.10*(sr*tongue-lee)+.26*low-.05*(ss-low)+cos(drift)*.22*sd);
  e.bend+=(EAST*(crust.r-.5)+SOUTH*(crust.g-.5))*.34*close;
  e.rough=.60;
  e.ao=1.;
  if(trodden>.01){
    // Where people walk the snow is grey and firm, with one print beside the other.
    float near_=1.-smoothstep(.05,.17,px);
    vec3 first=soles(w.xz),second=soles(mat2(.8,.6,-.6,.8)*w.xz+7.3);
    vec2 lean=first.xy+mat2(.8,-.6,.6,.8)*second.xy;
    float deep=max(first.z,second.z)*near_;
    e.albedo=mix(e.albedo,mix(vec3(.50,.545,.60),vec3(.33,.385,.46),max(deep,.35*(1.-near_))),trodden*.85);
    e.bend=mix(e.bend,e.bend*.5+(EAST*lean.x+SOUTH*lean.y)*near_,trodden);
    e.ao=1.-.35*trodden*deep;
    e.rough=mix(e.rough,.45,trodden);
  }
  return e;
}
// Black ground with thin veils of pale ash, more of it in the hollows of the litter.
Earth cinder(vec4 broad,vec4 mid,vec4 fine){
  Grain bits=twice(LITTER,w.xz,1.5,.3);
  float pale=smoothstep(.45,.64,broad.g*.34+mid.r*.28+fine.b*.38)*(.35+.65*smoothstep(.4,.62,fine.r*.5+mid.a*.5));
  Earth e=earthOf(mix(vec3(.0165,.0155,.0148),vec3(.118,.114,.109),pale*.75),bits,.9,1.);
  e.rough=.95;
  return e;
}
`
