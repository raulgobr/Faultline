// A bowl in a hillside: dark topsoil at the rim, loam full of stones below it and
// fresh rock at the bottom. High up, where little grows, the rock begins sooner.
// Needs still() of terrain.js. uv holds the share of damage and 100 plus the metres
// below the old slope, see geometry-pass.js.
const RAGGED='.012+.07*texture(turbulence,w.xz*.31).a'
// Soil thins out over the grass in a ragged fringe. The country goes on for a while
// below it, so that nobody looks underneath the thrown-up rim into nothing.
export const hillFringe='if(excavation>.5&&excavated(w.xz)>.3)discard;'
export const dugHillGLSL=`
void dugHill(inout Surface s){
  if(uv.x<${RAGGED})discard;
  vec2 p=w.xz;
  vec4 dt=spread(p),dx=spread(w.zy),dz=spread(w.xy);
  float px=length(fwidth(w)),depth=uv.y-100.;
  vec3 m=normalize(n);
  float up=m.y,level=smoothstep(.45,.75,up);
  bool x=abs(m.x)>abs(m.z);
  vec2 wall=x?w.zy:w.xy;
  vec4 dw=x?dx:dz;
  vec4 broad=texture(turbulence,p*.027+w.y*.03),mid=texture(turbulence,p*.13+w.y*.17),fine=texture(turbulence,p*.71+w.y*.63);
  float down=depth+(mid.g-.5)*.7+(fine.r-.5)*.24;
  float bare=smoothstep(120.,215.,w.y+(broad.g-.5)*90.),bed=mix(1.35,.12,bare);
  vec3 humus=vec3(.058,.042,.027),loam=mix(vec3(.172,.12,.068),vec3(.128,.092,.058),smoothstep(.4,.62,broad.r));
  vec3 stone=mix(vec3(.225,.207,.178),vec3(.158,.15,.138),broad.b);
  vec3 tone=mix(humus,loam,smoothstep(.10,.42,abs(down)));
  tone=mix(tone,stone,smoothstep(bed,bed+.8,down));
  tone*=1.+.24*(texture(turbulence,vec2(depth*.37,broad.a*.13)).r-.5)*smoothstep(.6,1.3,depth)*(1.-level);
  Grain soil=still(SOIL,level>.5?p:wall,1.3,level>.5?dt:dw);
  Grain rubble=still(RUBBLE,level>.5?p*mat2(.8,.6,-.6,.8):wall+.37,2.,level>.5?dt:dw);
  float heap=smoothstep(.45,.6,mid.r*.62+fine.r*.2+broad.g*.18+.16*smoothstep(bed-.6,bed+1.,down)-.05);
  s.albedo=mix(tone*soil.tone,mix(stone*1.12,tone,.3)*rubble.tone,heap);
  // What went off here has blackened the bottom.
  float burnt=smoothstep(.35,.62,broad.a*.5+mid.b*.5)*smoothstep(.3,1.6,depth);
  s.albedo*=1.-.5*burnt;
  s.rough=mix(.96,rubble.rough,heap);
  s.ao=clamp(.42+.62*luma(mix(soil.tone,rubble.tone,heap)),.35,1.);
  vec2 slope=mix(soil.slope*1.25,rubble.slope*1.3,heap);
  vec3 T=level>.5?EAST:x?SOUTH:EAST,B=level>.5?SOUTH:vec3(0.,1.,0.);
  vec2 lump=vec2(mid.a-.5,mid.b-.5)*.85+vec2(fine.b-.5,fine.a-.5)*.7;
  s.normal=normalize(m+(T*slope.x+B*slope.y)+(T*lump.x+B*lump.y)*(1.-smoothstep(.05,.3,px)));
  if(climate.z>0.){
    float pond=climate.z*2.2-1.6+2.*(mid.b-.5)+1.3*(broad.r-.5)-12.*(1.-smoothstep(.9,.985,up));
    flood(s,pond,smoothstep(.05,.8,climate.z),.42,.5);
  }
}
`
