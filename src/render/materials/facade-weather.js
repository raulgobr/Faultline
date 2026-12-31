// What rain, soot and repairs have done to a facade. Everything here lives in
// metres of the wall, so a storey keeps its stains when its panel is merged
// with others, cut out or falling.
export const facadeWeatherGLSL=`
// Read once for all layers of a facade.
struct Soil{
  float run;    // rain carries dirt down in long streaks. Around 0, about +-.5
  float fine;   // the same a hand wide, 0 to 1
  float cloud;  // paler and darker areas of some metres, around 0
  float spot;   // blotches of a metre or two, 0 to 1
};
Soil soil;
void readSoil(Site a){
  vec4 t=texture(turbulence,a.metres*vec2(.17,.011)+a.luck.xy*7.),u=texture(turbulence,a.metres*vec2(.031,.024)+a.luck.zw*5.);
  soil=Soil((t.r-.5)*.62+(t.b-.5)*.38,t.a,(u.r-.5)*.7+(u.g-.5)*.4,u.b);
}
float runoff(Site a){return soil.run;}
float blotches(Site a){return soil.cloud;}

// Bricks that were replaced in another year: a patch with a toothed edge.
void mended(inout Surface m,Site a,vec2 h){
  vec2 cell=vec2(2.7,1.35),g=(a.metres+a.luck.xy*17.)/cell,own=floor(g);
  vec2 dice=hash22(own+a.lot*3.1);
  if(dice.x<.86)return;
  vec2 edge=(.5-abs(fract(g)-.5))*cell-vec2(.1+.5*dice.y,.05+.3*fract(dice.y*7.));
  edge.x+=.11*mod(floor(a.metres.y/.15),2.);
  float part=over(edge.x,h.x)*over(edge.y,h.y);
  m.albedo*=mix(vec3(1.),dice.y<.55?vec3(1.34,1.22,1.12):vec3(.66,.72,.76),part);
}
// Water leaves the ends of a sill first and takes the dirt of the ledge along.
float sillStain(Site a,Layout l,vec2 p,vec2 size,float height,vec2 h){
  float below=height<l.sill?l.sill-height:height>l.head?l.sill+4.-height:9.;
  float x=abs(p.x)/(.5*size.x);
  float ends=exp(-sq((x-.94)*7.))*.8+.35*(1.-smoothstep(.85,1.1,x));
  return ends*exp(-below*.8)*smoothstep(.3,.7,soil.fine)*(1.-smoothstep(.15,.6,h.x));
}
// The street throws its dirt at the lowest storeys, and under a ledge no rain
// washes it off. drop: metres below the next ledge.
void grime(inout Surface m,Site a,float y,float drop,float amount){
  float foot=exp(-(a.level*4.+y)*.13),under=exp(-max(drop,0.)*1.7);
  float dirt=clamp((.34*foot+.42*under)*(.55+.9*soil.fine)+.25*soil.run,0.,.75)*amount;
  m.albedo*=mix(vec3(1.),vec3(.40,.385,.37),dirt);
}
`
