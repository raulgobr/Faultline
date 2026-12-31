import {WORN} from '../../game/boss-mesh.js'

// The paint of the great machine: thick coats over plate that has stood in the harbour
// for years. Its models bring in uv.x how far the nearest edge of a plate is, in metres,
// and in uv.y a number of its own for every plate. Needs finish.js and common.js.
export const goliathGLSL=`
bool onGoliath(){return id==6.&&seed<=${WORN.BODY}.&&seed>${WORN.BODY-40}.;}
// 0 body, 1 shin, 2 foot, 3 thigh. Ten more once it has burnt out.
float goliathPart(){return mod(${WORN.BODY}.-seed,10.);}
bool goliathBurnt(){return ${WORN.BODY}.-seed>9.5;}
void goliathSurface(inout Surface s){
  float px=pixelSize(),edge=uv.x,key=fract(uv.y),part=goliathPart();
  vec3 n=normalize(face),p=local+key*vec3(31.,17.,23.);
  // A thigh lies flat when it walks, so its rain runs to the inside of the bend.
  vec3 down=part==3.?vec3(0.,0.,-1.):vec3(0.,-1.,0.);
  vec3 side=cross(n,down);
  float wall=length(side);
  side=wall>.1?side/wall:normalize(vec3(n.y,n.z,n.x)-n*dot(n,vec3(n.y,n.z,n.x)));
  vec3 way=cross(side,n);
  float a=dot(local,side),d=dot(local,way);
  vec4 cloud=grain3(p*vec3(.9,.7,.9)),mid=grain3(p*6.3);
  // Every plate took the paint in its own way, and the sun has bleached what lies flat.
  vec3 paint=base*(1.+(key-.5)*.3)*mix(vec3(1.05,1.,.92),vec3(.95,1.,1.07),fract(key*7.3));
  float flat_=max(0.,-dot(n,down));
  paint=mix(paint,paint*1.18+.018,flat_*.6*cloud.x);
  s.albedo=paint*(.86+.26*cloud.x);
  s.rough=.47+.2*(mid.x-.5)+.06*flat_;
  s.f0=.045;
  relief(s,mid.yzw*.012+cloud.yzw*.02);
  // Rolled steel shows through: a soft grain across the plate.
  vec4 grit=grain3(local*vec3(61.,47.,61.));
  relief(s,grit.yzw*.012*resolved(.02,px));
  // Rain draws dirt down from every ledge, in runs of many widths.
  float run=grain3(vec3(a*7.,d*.42,key*50.)).x*.6+grain3(vec3(a*23.,d*.9,key*50.+9.)).x*.4;
  float runs=smoothstep(.46,.78,run)*wall;
  s.albedo*=1.-.42*runs;
  s.rough+=.1*runs;
  // Grime sits where nothing wipes it off.
  float dirt=smoothstep(.92,.3,cavity)*(.55+.6*mid.x);
  coat(s,vec3(.030,.027,.023),.86,clamp(dirt*.8,0.,.85));
  // Rust runs out of joints and bolts, most of it close to the edges.
  float bleed=smoothstep(.58,.76,grain3(vec3(a*13.,d*.75,key*31.+4.)).x)*(.25+exp(-edge/.16))*wall;
  coat(s,vec3(.15,.062,.026)*(.7+.6*mid.x),.84,clamp(bleed*.75,0.,.7));
  // Edges are knocked bare: primer first, then steel, rusty where it is old. Two chips in
  // three sit within three centimetres of an edge, hardly any on the open plate.
  float flake=grain3(p*19.).x*.55+grain3(p*51.).x*.45,near=resolved(.045,px);
  float worn=exp(-edge/.028)*.42+exp(-edge/.11)*.12+(cloud.x-.5)*.16;
  float primer=smoothstep(.77,.81,flake+worn),bare=smoothstep(.85,.89,flake+worn);
  float far_=exp(-edge/.05)*.32*(1.-near);
  coat(s,vec3(.20,.105,.066),.7,max(primer*near,far_*.6)*.9);
  coat(s,mix(vec3(.36,.35,.33),vec3(.15,.072,.036),smoothstep(.5,.7,mid.x)),.42,bare*near);
  s.metal=bare*near*smoothstep(.65,.5,mid.x);
  // Scars of rounds and the soot of fires, wide and soft.
  float soot=smoothstep(.60,.80,grain3(local*.42+7.7).x)*(.5+.5*mid.x);
  coat(s,vec3(.018,.017,.016),.9,soot*.5);
}
// What lies over all finishes: the dust of the streets on its legs, the soot of its end.
void goliathWear(inout Surface s){
  float part=goliathPart(),px=pixelSize();
  vec4 lump=grain3(local*vec3(3.1,2.3,3.1));
  if(part==1.||part==2.){
    float low=part==2.?.62:smoothstep(.05,-.5,local.y/size.y)*.6;
    float lying=max(0.,s.normal.y),fine=grain3(local*vec3(29.,17.,29.)).x;
    float dust=low*(.35+.75*lying+.5*smoothstep(.95,.5,cavity))*smoothstep(.22,.62,lump.x*.7+fine*.3);
    coat(s,vec3(.235,.215,.185)*(.8+.4*fine),.93,clamp(dust,0.,.82));
    s.metal*=1.-clamp(dust*1.2,0.,1.);
  }
  if(goliathBurnt()){
    float black=smoothstep(.12,.55,lump.x);
    vec3 ash=mix(vec3(.052,.036,.027),vec3(.016,.015,.014),black);
    s.albedo=mix(s.albedo*.34,ash,.55+.35*black);
    s.metal*=.25;
    s.rough=mix(s.rough,.88,.75);
    s.emit=vec3(0.);
  }
}
`
