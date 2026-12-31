// Hair of the smooth bodies in people.js: shells of combed locks for every
// level, and cards of loose strands on the close-up.
export const locksGLSL=`
const vec3 SKULL=vec3(0.,1.67,.03);
// Holes between the strands of a card. The temporal filter turns the noise into
// soft edges. From further away strands and holes melt into one grey, which
// would let the hair grow thin: the edge moves outwards with every step.
bool missing(float cover){
  vec2 t=uv*vec2(textureSize(bumps,0)),x=dFdx(t),y=dFdy(t);
  float level=clamp(.5*log2(max(dot(x,x),dot(y,y))),0.,4.);
  return (cover-.5)*mix(2.6,1.2,min(level*.5,1.))+.5+.07*level<=ign(gl_FragCoord.xy,frameIndex);
}
// Which way the strands run here, from the root to the tip.
vec3 strandWay(vec3 n,vec3 o){
  if(stuff!=OF_CARDS)return turned(normalize(vec3(o.x*.25,-1.,o.z*.25)));
  vec3 px=dFdx(w),py=dFdy(w),t=cross(py,n)*dFdx(uv).y+cross(n,px)*dFdy(uv).y;
  return normalize(t+vec3(0.,-1e-6,0.));
}
void locksSurface(inout Surface s,vec3 paint,vec3 bump,float px){
  bool cards=stuff==OF_CARDS;
  // Strands fall from the crown, every lock a little lighter or darker.
  vec3 o=local-SKULL,dye=max(dyed(paint),vec3(.006));
  float a=atan(o.x,o.z),fine=resolved(.004,px),mid=resolved(.011,px);
  vec4 lock=grain3(vec3(a*13.,o.y*9.,seed)),wisp=grain3(vec3(a*36.,o.y*12.,2.+seed)),strand=grain3(vec3(a*84.,o.y*13.,5.+seed));
  // On cards the picture has the strands, here only whole locks differ.
  float own=cards?.35:1.;
  s.albedo=dye*(1.+own*((lock.x-.5)*.44-.12+(wisp.x-.5)*.5*mid+(strand.x-.5)*.4*fine));
  s.ao*=1.-.4*own*smoothstep(.5,.25,wisp.x)*mid;
  vec3 across=vec3(cos(a),0.,-sin(a)),down=strandWay(s.normal,o);
  relief(s,across*(lock.y*.16+(wisp.y*.16*mid+strand.y*.1*fine)*own));
  // A strand mirrors along its whole length. Turning the normal towards the
  // sunlit direction across the strand stretches the highlight sideways. Every
  // lock leans a little more or less, which breaks the ring into streaks.
  down=normalize(down+s.normal*((wisp.x-.5)*.34*mid+(lock.x-.5)*.2-.06));
  vec3 h=normalize(V+sun),best=h-down*dot(h,down);
  s.normal=normalize(mix(s.normal,normalize(best+s.normal*.001),(cards?.46:.3)*step(0.,dot(best,s.normal))));
  // Only some strands shine, the gaps between them do not: black hair gets a
  // narrow streaky light and no grey cap. The thermal mask takes anything that
  // mirrors less than .0357 for cloth or skin, see post-mask.js.
  float shine=smoothstep(.42,.78,strand.x*.5*fine+wisp.x*(1.-.5*fine))*mid;
  s.rough=mix(cards?.7:.88,cards?.36:.47,shine);
  s.f0=cards?.044:.037;
  // Light shines through the thin outline, blond hair glows there.
  float rim=pow(1.-clamp(dot(s.normal,V),0.,1.),3.);
  s.albedo=min(s.albedo*(1.+.7*rim*own+.35*rim),vec3(.8));
  s.rough*=1.-.4*climate.z;
  s.albedo*=1.-.35*climate.z;
}
`
