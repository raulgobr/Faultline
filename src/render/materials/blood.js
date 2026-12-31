import {KIND} from '../glsl.js'

// Stains of blood on flat quads, see game/blood.js. The colour of the part
// carries numbers: which kind of stain, how wet it is and how much is left of
// it. Where there is no blood the fragment is thrown away, and a thin edge
// becomes a pattern of dots that the next pictures average out.
export const bloodGLSL=`
// How thick the film is at a point from -1 to 1. Below zero there is none.
float poolFilm(vec2 q,float seed){
  float a=atan(q.y,q.x),r=length(q);
  vec2 d=q/max(r,1e-4);
  // Seams between slabs and the slope of the street give a pool its lobes.
  float edge=.66+.2*(noise2(d*1.1+seed)-.5)*2.+.1*(noise2(d*3.1+seed*1.7)-.5)*2.;
  return edge-r+.018*(noise2(q*21.+seed)-.5);
}
// Round drops thrown over a cone that opens along +y.
float spotFilm(vec2 q,float seed){
  float film=-1.;
  for(int layer=0;layer<3;layer++){
    float cells=layer==0?3.:layer==1?6.:11.;
    vec2 g=(q*.5+.5)*cells,c=floor(g);
    for(int k=0;k<4;k++){
      vec2 i=c+vec2(k&1,k>>1)-step(fract(g),vec2(.5));
      vec2 h=hash22(i+seed*3.7+float(layer)*19.),at=((i+.25+.5*h)/cells-.5)*2.;
      float along=at.y*.5+.5,wide=.16+.62*along;
      if(abs(at.x)>wide||along<.02||along>.98)continue;
      float keep=hash12(i*1.7+seed+float(layer)*7.);
      if(keep>(layer==0?.5:.62)*(1.15-along))continue;
      float r=(.16+.3*h.x)/cells*(layer==0?1.5:1.);
      vec2 to=q-at;
      // Drops that fly fast leave long marks.
      to.y*=mix(.9,.52,along);
      film=max(film,(r-length(to))*2.2);
    }
  }
  return film;
}
float smearFilm(vec2 q,float seed){
  // Streaks of cloth and hands along the way, torn at both ends.
  float streak=noise2(vec2(q.x*7.+seed,q.y*.8+seed))*.6+noise2(vec2(q.x*19.-seed,q.y*1.7))*.4;
  float body=1.-abs(q.x)*(1.02+.3*noise2(vec2(q.y*2.3,seed)));
  float ends=smoothstep(1.,.78,abs(q.y)+.2*streak);
  return (body*ends-.2-.44*streak)*.8;
}
float dropFilm(vec2 q,float seed){
  float a=atan(q.y,q.x),r=length(q),spikes=.08*pow(abs(sin(a*4.5+seed)),6.);
  return .55+spikes+.05*sin(a*3.+seed)-r;
}
float splashFilm(vec2 q,float seed){
  vec2 at=q-vec2(0.,.28);
  float r=length(at),a=atan(at.y,at.x);
  float ray=.3+.17*noise2(vec2(a*2.7,seed))+.2*pow(noise2(vec2(a*6.1,seed+4.)),3.);
  float film=ray-r;
  // Single drops around it.
  vec2 g=q*5.+seed,c=floor(g),h=hash22(c);
  float far=length((c+.25+.5*h-seed)/5.-vec2(0.,.28));
  if(h.x<.8-far)film=max(film,(.03+.05*h.y)*(1.2-far)-length(g-c-.25-.5*h)/5.);
  // It runs down in a few thin lines.
  for(int k=0;k<4;k++){
    float x=(hash12(vec2(float(k),seed))-.5)*.62,len=.35+.85*hash12(vec2(seed,float(k)+3.));
    float down=.28-q.y,wide=.02+.012*hash12(vec2(float(k)+9.,seed));
    if(down>0.&&down<len)film=max(film,wide*(1.-.45*down/len)-abs(q.x-x-.02*sin(q.y*9.+seed)));
    film=max(film,wide*1.35-length(vec2(q.x-x-.02*sin((.28-len)*9.+seed),(down-len)*.7)));
  }
  return film;
}
void bloodSurface(inout Surface s){
  vec3 data=floor(tint.rgb*255.+.5);
  float kind=floor(data.r/32.),wet=data.g/255.,left=data.b/255.;
  vec2 q=uv*2.-1.;
  float film=kind<.5?poolFilm(q,seed):kind<1.5?spotFilm(q,seed):kind<2.5?smearFilm(q,seed):kind<3.5?dropFilm(q,seed):splashFilm(q,seed);
  float soft=max(fwidth(film),1e-4);
  float cover=clamp(film/soft+.5,0.,1.)*(kind>1.5&&kind<2.5?clamp(film*4.+.25,0.,1.):1.)*left;
  if(cover<=ign(gl_FragCoord.xy,0.))discard;
  // Fresh blood is dark because it is thick, and thin at the rim. It dries
  // from the edge to the middle, and turns brown.
  float thick=smoothstep(-.06,kind<.5?.34:.2,film),dry=clamp((1.-wet)*1.5-thick*.5,0.,1.);
  vec3 fresh=mix(vec3(.105,.0062,.005),vec3(.036,.0019,.0018),thick);
  vec3 old=mix(vec3(.052,.0125,.0085),vec3(.021,.0062,.005),thick);
  s.albedo=mix(fresh,old,dry)*(.88+.24*noise2(q*17.+seed));
  s.metal=0.;
  // Less than water: a red film that mirrors the whole sky looks like glass.
  s.f0=mix(.0085,.016,dry);
  // It follows the grain of the ground, so it shines without being a mirror.
  s.rough=mix(mix(.46,.24,thick),.72,dry);
  // Drawn with the things that move, yet it lies still: no heat, and a steady rim.
  s.kind=${KIND.SOLID};
}
`
