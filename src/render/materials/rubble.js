// Heaps of broken pieces. The game places a few large lumps and ledges per
// ruin. Their surface is filled here with thousands of smaller blocks,
// bricks, bars and boards, each with its own facet, colour and gap around it.
export const rubbleGLSL=`
// The upper envelope of tilted blocks, one per cell. Heights and distances
// are in cells. share: how many cells hold a block.
struct Heap{float high;vec2 tilt;vec2 id;float rim;};
Heap heapAt(vec2 m,float cell,float salt,float share){
  vec2 q=m/cell,i=floor(q);
  Heap top=Heap(-1.5,vec2(0.),vec2(0.),0.);
  for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){
    vec2 c=i+vec2(x,y),h=hash22(c+salt),k=hash22(c*1.37-salt);
    if(fract(h.x*17.3+k.y*5.1)>share)continue;
    vec2 d=q-c-.1-.8*h,axis=normalize(k-.499),cross_=vec2(-axis.y,axis.x);
    vec2 r=vec2(dot(d,axis),dot(d,cross_)),over=abs(r)-vec2(.3+.33*k.x,.19+.24*k.y);
    vec2 lean=(fract(h*vec2(7.7,9.1)+k.yx)-.5)*1.15;
    float side=max(over.x,over.y),z=.5*fract(h.y*13.1+k.x)+dot(lean,d)-3.*max(side,0.);
    if(z<=top.high)continue;
    vec2 away=over.x>over.y?axis*sign(r.x):cross_*sign(r.y);
    top=Heap(z,side>0.?away*2.6-lean:-lean,c+h,side);
  }
  return top;
}
// Bent bars, pipes and boards. x cover, y position across from -1 to 1,
// z kind (0 bar, 1 pipe, 2 board), w direction.
vec4 barAt(vec2 m,float cell,float salt,float share,float px){
  vec2 q=m/cell,i=floor(q);
  vec4 best=vec4(0.);
  for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){
    vec2 c=i+vec2(x,y),h=hash22(c+salt),k=hash22(c*1.71-salt);
    if(k.y>share)continue;
    float kind=floor(fract(k.x*9.7+h.y)*4.6-1.6),angle=k.x*6.2832,r=kind<.5?.011:kind<1.5?.026:.055;
    vec2 d=(q-c-h)*cell,axis=vec2(cos(angle),sin(angle));
    float along=dot(d,axis),across=dot(d,vec2(-axis.y,axis.x))+(kind<.5?.22*(h.x-.5)*along*along/cell:0.);
    float reach=cell*(.25+.4*h.y),cover=bandAA(across,-r,r,px)*(1.-smoothstep(reach-.02,reach,abs(along)));
    if(cover>best.x)best=vec4(cover,clamp(across/r,-1.,1.),max(kind,0.),angle);
  }
  return best;
}
// Colour of one block: cement, now and then plaster, brick, felt or timber.
vec3 blockTone(vec2 id,float red,vec3 pale){
  float a=hash12(id*3.17+1.3),b=hash12(id*5.71+9.2);
  if(a<red)return mix(vec3(.2,.075,.045),vec3(.34,.155,.09),b);
  a=(a-red)/(1.-red);
  if(a<.05)return vec3(.055,.052,.05);
  if(a<.12)return vec3(.57,.55,.5);
  if(a<.16)return vec3(.27,.175,.095);
  return pale*(.66+.66*b);
}
// Average of blockTone, for pieces too small to see.
vec3 heapTone(float red,vec3 pale){return mix(pale*.96+vec3(.018,.012,.004),vec3(.27,.115,.068),red);}

void rubbleSurface(inout Surface s,Piece p){
  float red=tint.r>tint.b*1.4?.5:.05,px=p.px;
  vec2 m=p.m;
  vec3 pale=mix(mineralTone(base),vec3(.33,.31,.275),.6),mean=heapTone(red,pale);
  vec4 slow=texture(turbulence,m*.047)-.5,lump=texture(turbulence,m*.21+.3)-.5;
  Photo dirt=photoWide(RUBBLE,m),stone=photoTurned(CONCRETE_ROUGH,m,1.1);
  float fine=1.-smoothstep(.2,.55,px/.3),wide=1.-smoothstep(.22,.6,px/.95);
  vec3 c=mean*mix(vec3(1.),dirt.tone,.9);
  vec2 tilt=dirt.tilt*1.15;
  float ao=mix(.74,1.,fine);
  if(fine>0.){
    Heap h=heapAt(m,.3,3.7,.86);
    float shown=smoothstep(-.2,-.06,h.high)*fine;
    c=mix(c,blockTone(h.id,red,pale)*mix(vec3(1.),stone.tone,.7),shown);
    tilt=mix(tilt,h.tilt*.72+stone.tilt*.7,shown);
    ao=mix(ao,mix(.42,1.,smoothstep(-.35,.36,h.high)),fine);
  }
  if(wide>0.){
    Heap h=heapAt(m+7.3,.95,11.9,.46);
    float shown=smoothstep(-.16,-.1,h.high)*wide;
    // Loose dirt gathers at the foot of a large block and in its shade.
    ao*=mix(1.,mix(.5,1.,smoothstep(.5,-.05,-h.high-.1)),wide*step(-1.4,h.high));
    c=mix(c,blockTone(h.id+4.,red*.7,pale)*stone.tone,shown);
    tilt=mix(tilt,h.tilt*.62+stone.tilt*.9+lump.rg*.8,shown);
    ao=mix(ao,mix(.55,1.,smoothstep(-.15,.25,h.high)),shown);
  }
  vec4 bar=barAt(m+3.1,.9,5.3,.34,px);
  vec2 across=vec2(-sin(bar.w),cos(bar.w));
  vec3 iron=bar.z<.5?vec3(.13,.062,.034):bar.z<1.5?vec3(.2,.2,.195):vec3(.3,.205,.12);
  c=mix(c,iron,bar.x);
  tilt=mix(tilt,across*bar.y*(bar.z<1.5?1.4:.15),bar.x);
  tilt+=slow.rg*1.1+lump.gb*.45*wide;
  pieceTilt(s,p,tilt);
  // Crushing covers everything that faces up with pale cement powder.
  float coat=clamp(.3+.36*smoothstep(.1,.85,s.normal.y)+.5*slow.b+.3*lump.a,.08,.8)*(1.-.55*climate.z);
  s.albedo=mix(c,mix(vec3(.4,.37,.32),vec3(.38,.29,.23),red),coat*(1.-.6*bar.x))*(1.+.35*slow.a);
  s.albedo*=mix(.62,1.,ao);
  s.ao=clamp(ao,.2,1.);
  s.rough=.95;
  pieceWeather(s,p,clamp(lump.r*2.,-1.,1.),0.);
}
`
