// Heaps of broken pieces. The game places a few large lumps and ledges per
// ruin. Their surface is filled here with thousands of smaller blocks,
// bricks, bars and boards, each with its own facet, colour and gap around it.
export const rubbleGLSL=`
// The upper envelope of tilted blocks, one per cell. Heights and distances
// are in cells. share: how many cells hold a block.
struct Heap{float high;vec2 tilt;vec2 id;float rim;};
Heap heapAt(vec2 m,float cell,float salt,float share){
  vec2 q=m/cell,i=floor(q);
  Heap top=Heap(-.6,vec2(0.),vec2(0.),0.);
  for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){
    vec2 c=i+vec2(x,y),h=hash22(c+salt),k=hash22(c*1.37-salt);
    if(fract(h.x*17.3+k.y*5.1)>share)continue;
    vec2 d=q-c-.1-.8*h,axis=normalize(k-.499),cross_=vec2(-axis.y,axis.x);
    vec2 r=vec2(dot(d,axis),dot(d,cross_));
    // Two opposite corners are cut, so no two blocks share an outline.
    vec2 room=vec2(.3+.3*k.x,.2+.24*k.y),over=abs(r)-room;
    float cut=(r.x*(k.y-.5)+r.y*sign(k.x-.5)*.8)-.62*room.y-.1*h.y,side=max(max(over.x,over.y),cut);
    vec2 lean=(fract(h*vec2(7.7,9.1)+k.yx)-.5)*1.7;
    float z=.62*fract(h.y*13.1+k.x)+dot(lean,d)-2.6*max(side,0.);
    if(z<=top.high)continue;
    vec2 away=side==cut?normalize(axis*(k.y-.5)+cross_*sign(k.x-.5)*.8):over.x>over.y?axis*sign(r.x):cross_*sign(r.y);
    top=Heap(z,side>0.?away*2.3-lean:-lean,c+h,side);
  }
  return top;
}
const float COARSE=.95,FINE=.31;
// Height of the whole heap above its lowest gaps, in metres.
float heapHigh(vec2 m,bool small){
  float a=heapAt(m+7.3,COARSE,11.9,.5).high*COARSE*.42;
  return small?max(a,heapAt(m,FINE,3.7,.86).high*FINE*.8+.02):max(a,.1);
}
const float HEAP_TOP=.36,HEAP_ALL=.48;
// Walks the view ray down into the heap, like breakRelief does for one face.
void heapRelief(inout Piece p){
  // A thin ledge holds a flatter heap, or the ray would leave below it.
  float squash=min(1.,.75*pieceThin()/HEAP_ALL);
  if(quality<1.5||p.px>.05||squash<.2)return;
  vec2 slide=pieceSlide(p)*squash;
  slide*=min(1.,2.6/max(length(slide),1e-4));
  bool small=p.px<.007;
  float z=HEAP_ALL/7.*ign(gl_FragCoord.xy,frameIndex),before=0.,last=0.;
  for(int i=0;i<7;i++){
    float over=heapHigh(p.m+slide*z,small)-(HEAP_TOP-z);
    if(over>=0.){z=mix(z,last,over/max(over-before,1e-4));break;}
    before=over;last=z;z+=HEAP_ALL/7.;
  }
  z=min(z,HEAP_ALL);
  if(pieceOutside(p,slide*z,z*squash))discard;
  pieceShift(p,slide*z);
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
    float along=dot(d,axis),across=dot(d,vec2(-axis.y,axis.x))+(kind<.5?.3*(h.x-.5)*along*along/cell:0.);
    float reach=cell*(.25+.4*h.y),cover=bandAA(across,-r,r,px)*(1.-smoothstep(reach-.02,reach,abs(along)));
    if(cover>best.x)best=vec4(cover,clamp(across/r,-1.,1.),max(kind,0.),angle);
  }
  return best;
}
// Colour of one block: cement, now and then plaster, brick, felt or timber.
vec3 blockTone(vec2 id,float red,vec3 pale){
  float a=hash12(id*3.17+1.3),b=hash12(id*5.71+9.2);
  if(a<red)return mix(vec3(.17,.065,.04),vec3(.3,.135,.08),b);
  a=(a-red)/(1.-red);
  if(a<.06)return vec3(.05,.048,.046);
  if(a<.12)return vec3(.48,.465,.42);
  if(a<.16)return vec3(.23,.15,.082);
  return pale*(.55+.75*b);
}
// Average of blockTone, for pieces too small to see.
vec3 heapTone(float red,vec3 pale){return mix(pale*.9+vec3(.016,.012,.006),vec3(.235,.1,.06),red);}

void rubbleSurface(inout Surface s,Piece p){
  float red=tint.r>tint.b*1.4?.5:.05;
  heapRelief(p);
  vec2 m=p.m;
  float px=p.px;
  vec3 pale=mix(mineralTone(base),vec3(.27,.255,.228),.6),mean=heapTone(red,pale);
  vec4 slow=cloud(p,m,.047),lump=cloud(p,m+1.4,.21);
  Photo dirt=photoWide(p,RUBBLE),stone=photoAt(p,CONCRETE_ROUGH,m,1.1,1.);
  float fine=1.-smoothstep(.2,.55,px/FINE),wide=1.-smoothstep(.22,.6,px/COARSE);
  vec3 c=mean*mix(vec3(1.),dirt.tone,.9);
  vec2 tilt=dirt.tilt*1.15;
  float ao=mix(.72,.8,fine);
  Heap a=heapAt(m+7.3,COARSE,11.9,.5);
  float block=a.high*COARSE*.42;
  if(fine>0.){
    Heap h=heapAt(m,FINE,3.7,.86);
    float shown=smoothstep(-.32,-.2,h.high)*fine;
    c=mix(c,blockTone(h.id,red,pale)*mix(vec3(1.),stone.tone,.7),shown);
    tilt=mix(tilt,h.tilt*.8+stone.tilt*.6,shown);
    ao=mix(ao,mix(.36,1.,smoothstep(-.4,.42,h.high)),fine);
    // Small pieces in the lee of a large block are in its shade.
    ao*=mix(1.,.55,wide*smoothstep(-.2,.05,block));
    block-=max(h.high*FINE*.8+.02,.0);
  }
  float shown=smoothstep(-.015,.015,block-(fine>0.?0.:.1))*wide;
  c=mix(c,blockTone(a.id+4.,red*.7,pale)*stone.tone,shown);
  tilt=mix(tilt,a.tilt*.75+stone.tilt*.9+lump.rg*.8,shown);
  ao=mix(ao,mix(.5,1.,smoothstep(-.1,.3,a.high)),shown);
  vec4 bar=barAt(m+3.1,.9,5.3,.3,px);
  vec3 iron=bar.z<.5?vec3(.13,.062,.034):bar.z<1.5?vec3(.18,.18,.175):vec3(.25,.17,.1);
  c=mix(c,iron,bar.x);
  tilt=mix(tilt,vec2(-sin(bar.w),cos(bar.w))*bar.y*(bar.z<1.5?1.4:.15),bar.x);
  tilt+=slow.rg*1.1+lump.gb*.45*wide;
  pieceTilt(s,p,tilt);
  // Crushing covers everything that faces up with pale cement powder.
  float coat_=clamp(.22+.34*smoothstep(.1,.85,s.normal.y)+.5*slow.b+.3*lump.a,.06,.72)*(1.-.55*climate.z);
  s.albedo=mix(c,mix(vec3(.33,.305,.265),vec3(.31,.235,.185),red),coat_*(1.-.6*bar.x))*(1.+.35*slow.a);
  s.albedo*=mix(.6,1.,ao);
  s.ao=clamp(ao,.2,1.);
  s.rough=.95;
  pieceWeather(s,p,clamp(lump.r*2.,-1.,1.),0.);
}
`
