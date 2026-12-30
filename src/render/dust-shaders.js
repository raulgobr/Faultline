import {gridGLSL,layeredMain} from './dust-grid.js'

// The passes of the dust simulation, in the order dust.js runs them.
//   velocity  xyz in m/s, w the part of the dust there that is still fresh
//   density   r mineral dust and g soot as extinction per metre, b heat,
//             a air forced out of this cell per second (this step only)
// Extinction 1 means that one metre of cloud hides 63% of what is behind it.
export const DENSITY_RANGE=3 // largest extinction the display volume stores

const px='ivec2 px=ivec2(gl_FragCoord.xy);'
const solids=`
uniform sampler2D roofs; // height in metres of whatever stands on each column
bool solid(ivec3 c){return (float(c.y)+.5)*CELL<texelFetch(roofs,c.xz,0).r;}
`
// Which neighbours of a cell hold air: west east below above north south,
// then 64 = air inside the solved region, 128 = air.
export const maskShader=s=>gridGLSL(s)+`
uniform sampler2D roofs;
out uvec4 color;
float roof(ivec2 c){return texelFetch(roofs,clamp(c,ivec2(0),N.xz-1),0).r;}
void main(){
  ${px}
  ivec3 b=blockAt(px);
  float here=roof(b.xz),w=roof(b.xz-ivec2(1,0)),e=roof(b.xz+ivec2(1,0)),n=roof(b.xz-ivec2(0,1)),s=roof(b.xz+ivec2(0,1));
  bool edge=b.x<1||b.z<1||b.x>N.x-2||b.z>N.z-2;
  uvec4 bits;
  for(int k=0;k<4;k++){
    int j=b.y*4+k;
    float y=(float(j)+.5)*CELL;
    uint f=0u;
    if(y>=w)f|=1u;
    if(y>=e)f|=2u;
    if(j>0&&y-CELL>=here)f|=4u;
    if(y+CELL>=here)f|=8u;
    if(y>=n)f|=16u;
    if(y>=s)f|=32u;
    if(y>=here){f|=128u;if(!edge&&j<N.y-1)f|=64u;}
    bits[k]=f;
  }
  color=bits;
}
`
export const curlShader=s=>gridGLSL(s)+`
uniform sampler2D velocity;
out vec4 color;
vec3 v(ivec3 c){return texelFetch(velocity,at(clamp(c,ivec3(0),N-1)),0).xyz;}
void main(){
  ivec3 c=cellAt(ivec2(gl_FragCoord.xy));
  vec3 w=v(c-ivec3(1,0,0)),e=v(c+ivec3(1,0,0)),d=v(c-ivec3(0,1,0)),u=v(c+ivec3(0,1,0)),n=v(c-ivec3(0,0,1)),s=v(c+ivec3(0,0,1));
  vec3 spin=vec3((u.z-d.z)-(s.y-n.y),(s.x-n.x)-(e.z-w.z),(e.y-w.y)-(u.x-d.x))*(.5/CELL);
  color=vec4(spin,length(spin));
}
`
// First half of a MacCormack step: carry everything along the flow.
export const carryShader=s=>gridGLSL(s)+solids+`
uniform sampler2D velocity,density;
uniform float dt,fall;
layout(location=0) out vec4 newVelocity;
layout(location=1) out vec4 newDensity;
void main(){
  ${px}
  ivec3 c=cellAt(px);
  vec4 v=texelFetch(velocity,px,0);
  if(solid(c)){newVelocity=v;newDensity=texelFetch(density,px,0);return;}
  vec3 p=vec3(c)+.5,back=p-v.xyz*(dt/CELL);
  newVelocity=grid(velocity,back);
  back.y+=fall*(c.y==0?4.:1.)*dt/CELL; // piles up on the street
  newDensity=within(back)?grid(density,back):vec4(0.);
}
`
// Second half: undo the blur of the first, then let gravity, heat, swirl and
// wind act. Cold dense dust is heavier than air, which is what drives the
// front down the street.
export const forceShader=s=>gridGLSL(s)+solids+`
uniform sampler2D velocity,density,carriedVelocity,carriedDensity,curl;
uniform float dt,fall,weight,lift,swirl,age;
uniform vec4 fading; // youth lost per second, share of dust lost per second when young and old, clumping when old
uniform vec2 wind;
layout(location=0) out vec4 newVelocity;
layout(location=1) out vec4 newDensity;
float spin(ivec3 c){return texelFetch(curl,at(clamp(c,ivec3(0),N-1)),0).w;}
void bounds(sampler2D field,vec3 p,out vec4 low,out vec4 high){
  ivec3 b=clamp(ivec3(floor(p-.5)),ivec3(0),N-2);
  low=vec4(1e9);high=vec4(-1e9);
  for(int i=0;i<8;i++){
    vec4 a=texelFetch(field,at(b+ivec3(i&1,(i>>1)&1,i>>2)),0);
    low=min(low,a);high=max(high,a);
  }
}
void main(){
  ${px}
  ivec3 c=cellAt(px);
  if(solid(c)){
    // Walls repeat the air beside them, so dust touches the facades and
    // smooth lookups next to a wall lose nothing.
    vec4 sum=vec4(0.);float n=0.,fresh=0.;
    for(int i=0;i<4;i++){
      ivec3 a=c+ivec3(i==0?-1:i==1?1:0,0,i==2?-1:i==3?1:0);
      if(a.x<0||a.z<0||a.x>=N.x||a.z>=N.z||solid(a))continue;
      sum+=texelFetch(density,at(a),0);fresh+=texelFetch(velocity,at(a),0).w;n+=1.;
    }
    newVelocity=vec4(0.,0.,0.,fresh/max(n,1.));
    newDensity=vec4(sum.rgb/max(n,1.),0.);
    return;
  }
  vec4 v0=texelFetch(velocity,px,0),d0=texelFetch(density,px,0);
  vec3 p=vec3(c)+.5,move=v0.xyz*(dt/CELL),sink=vec3(0.,fall*(c.y==0?4.:1.)*dt/CELL,0.);
  vec4 low,high;
  vec4 v=texelFetch(carriedVelocity,px,0)+.5*(v0-grid(carriedVelocity,p+move));
  bounds(velocity,p-move,low,high);
  v=clamp(v,low,high);
  vec4 d=texelFetch(carriedDensity,px,0);
  if(within(p-move+sink)){
    d+=.5*(d0-grid(carriedDensity,p+move-sink));
    bounds(density,p-move+sink,low,high);
    d=clamp(d,low,high);
  }
  float dust=max(d.x,0.),soot=max(d.y,0.),heat=d.z,load=dust+.25*soot;
  v.y+=dt*(lift*heat-weight*load/(1.+.55*load));
  float cloudy=smoothstep(.004,.08,dust+soot);
  if(cloudy>0.){
    vec3 rise=vec3(spin(c+ivec3(1,0,0))-spin(c-ivec3(1,0,0)),spin(c+ivec3(0,1,0))-spin(c-ivec3(0,1,0)),
      spin(c+ivec3(0,0,1))-spin(c-ivec3(0,0,1)));
    v.xyz+=dt*swirl*CELL*cloudy*cross(rise/(length(rise)+.02),texelFetch(curl,px,0).xyz);
  }
  // Still air takes over where there is no dust, and the street slows it.
  v.xyz*=exp(-dt*mix(.55,.07,cloudy));
  if(c.y==0)v.xz*=exp(-dt*.3);
  v.xz+=(wind*smoothstep(0.,60.,(float(c.y)+.5)*CELL)-v.xz)*(1.-exp(-dt*.035));
  float speed=length(v.xyz);
  v.xyz*=min(1.,48./max(speed,1e-3));
  float fresh=max(0.,min(v.w/max(dust+soot,1e-4),1.)-dt*fading.x),young=smoothstep(.15,.4,fresh);
  // Young dust hides everything. Later its grains clump and rain out, the
  // thickest parts first, so the street comes back into view. Thin haze has
  // too few grains to clump and stays much longer.
  float thick=dust+soot,clump=(1.-young)*fading.w*thick*min(thick*3.3,1.);
  float loss=mix(fading.z,fading.y,young)+age*.25+clump,keep=1./(1.+dt*loss);
  dust=max(0.,dust*keep-dt*.0001*(1.+age*12.));
  soot=max(0.,soot*keep/(1.+dt*.03)-dt*.0002);
  newVelocity=vec4(v.xyz,fresh*(dust+soot));
  newDensity=vec4(min(dust,4.),min(soot,4.),heat*exp(-dt*.42),0.);
}
`
// Emitters: one quad per layer that a source touches.
export const sourceVertex=s=>gridGLSL(s)+`
layout(location=0) in vec4 place;  // centre in cells, layer
layout(location=1) in vec4 size;   // half size in cells, seed
layout(location=2) in vec4 push;   // velocity, strength of the push
layout(location=3) in vec4 matter; // dust, soot, heat, air per second
out vec3 cell;
flat out vec4 middle,extent,motion,load;
void main(){
  vec2 corner=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;
  vec2 p=clamp(place.xz+corner*size.xz,vec2(0.),vec2(N.xz));
  int layer=int(place.w);
  cell=vec3(p.x,float(layer)+.5,p.y);
  middle=place;extent=size;motion=push;load=matter;
  gl_Position=vec4((p+vec2(at(ivec3(0,layer,0))))/SHEET*2.-1.,0.,1.);
}
`
export const sourceShader=s=>gridGLSL(s)+`
in vec3 cell;
flat in vec4 middle,extent,motion,load;
uniform float moving,time;
layout(location=0) out vec4 color;
layout(location=1) out vec4 fresh;
vec3 hash(vec3 p){
  p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);
  return fract((p.xxy+p.yxx)*p.zyx);
}
// Smooth random field with lumps of a few cells.
vec3 field(vec3 p){
  vec3 i=floor(p),f=p-i;
  f*=f*(3.-2.*f);
  vec3 sum=vec3(0.);
  for(int k=0;k<8;k++){
    vec3 o=vec3(k&1,(k>>1)&1,k>>2),w=mix(1.-f,f,o);
    sum+=hash(i+o)*(w.x*w.y*w.z);
  }
  return sum;
}
void main(){
  vec3 q=(cell-middle.xyz)/extent.xyz;
  float w=1.-dot(q,q);
  if(w<=0.)discard;
  // Torn, never a clean ball. Lumps of about eight metres hold still long
  // enough to push out bulges, smaller ones flicker.
  vec3 large=field(cell*CELL/7.+vec3(0.,time*.45,0.)),small=hash(floor(cell*.5)+floor(time*7.));
  float share=smoothstep(.28,.72,large.x);
  w=w*w*(.2+1.35*share+.4*(small.x-.5));
  float speed=length(motion.xyz);
  if(moving>.5)color=vec4(motion.xyz*(.35+1.2*share)+((large-.5)*2.2+(small-.5)*.6)*speed,min(1.,w*motion.w));
  else color=load*w;
  fresh=vec4(0.,0.,0.,(load.x+load.y)*w);
}
`
// Net flow into each cell, times the cell size. Pushes count as outflow.
export const divergenceShader=s=>gridGLSL(s)+`
uniform sampler2D velocity,density;
uniform usampler2D mask;
out vec4 color;
void main(){
  ${px}
  ivec3 b=blockAt(px);
  uvec4 m=texelFetch(mask,px,0);
  vec4 sum=vec4(0.);
  for(int k=0;k<4;k++){
    uint f=m[k];
    if((f&64u)==0u)continue;
    ivec3 c=ivec3(b.x,b.y*4+k,b.z);
    ivec2 p=at(c);
    vec3 v=texelFetch(velocity,p,0).xyz;
    float w=(f&1u)!=0u?texelFetch(velocity,p-ivec2(1,0),0).x:-v.x;
    float e=(f&2u)!=0u?texelFetch(velocity,p+ivec2(1,0),0).x:-v.x;
    float d=(f&4u)!=0u?texelFetch(velocity,at(c-ivec3(0,1,0)),0).y:-v.y;
    float u=(f&8u)!=0u?texelFetch(velocity,at(c+ivec3(0,1,0)),0).y:-v.y;
    float n=(f&16u)!=0u?texelFetch(velocity,p-ivec2(0,1),0).z:-v.z;
    float s=(f&32u)!=0u?texelFetch(velocity,p+ivec2(0,1),0).z:-v.z;
    sum[k]=.5*CELL*((e-w)+(u-d)+(s-n))-CELL*CELL*texelFetch(density,p,0).a;
  }
  color=sum;
}
`
// One weighted Jacobi iteration on four stacked cells at once.
export const pressureShader=s=>gridGLSL(s)+`
uniform sampler2D pressure,divergence;
uniform usampler2D mask;
uniform float omega;
out vec4 color;
vec4 has(uvec4 m,uint bit){return vec4(notEqual(m&uvec4(bit),uvec4(0u)));}
void main(){
  ${px}
  ivec3 b=blockAt(px);
  uvec4 m=texelFetch(mask,px,0);
  vec4 c=texelFetch(pressure,px,0);
  vec4 w=has(m,1u),e=has(m,2u),d=has(m,4u),u=has(m,8u),n=has(m,16u),s=has(m,32u);
  vec4 below=vec4(texelFetch(pressure,blockTexel(ivec3(b.x,max(b.y-1,0),b.z)),0).w,c.xyz);
  vec4 above=vec4(c.yzw,texelFetch(pressure,blockTexel(ivec3(b.x,min(b.y+1,BLOCKS-1),b.z)),0).x);
  vec4 sum=w*texelFetch(pressure,px-ivec2(1,0),0)+e*texelFetch(pressure,px+ivec2(1,0),0)+
    n*texelFetch(pressure,px-ivec2(0,1),0)+s*texelFetch(pressure,px+ivec2(0,1),0)+d*below+u*above;
  vec4 next=(sum-texelFetch(divergence,px,0))/max(w+e+d+u+n+s,1.);
  color=mix(c,next,omega)*has(m,64u);
}
`
export const projectShader=s=>gridGLSL(s)+`
uniform sampler2D velocity,pressure;
uniform usampler2D mask;
out vec4 color;
void main(){
  ${px}
  ivec3 c=cellAt(px),b=ivec3(c.x,c.y>>2,c.z);
  int k=c.y&3;
  ivec2 q=blockTexel(b);
  uint f=texelFetch(mask,q,0)[k];
  vec4 v=texelFetch(velocity,px,0);
  if((f&64u)!=0u){
    vec4 column=texelFetch(pressure,q,0);
    float p=column[k];
    float w=(f&1u)!=0u?texelFetch(pressure,q-ivec2(1,0),0)[k]:p;
    float e=(f&2u)!=0u?texelFetch(pressure,q+ivec2(1,0),0)[k]:p;
    float n=(f&16u)!=0u?texelFetch(pressure,q-ivec2(0,1),0)[k]:p;
    float s=(f&32u)!=0u?texelFetch(pressure,q+ivec2(0,1),0)[k]:p;
    float d=(f&4u)==0u?p:k>0?column[k-1]:texelFetch(pressure,blockTexel(b-ivec3(0,1,0)),0).w;
    float u=(f&8u)==0u?p:k<3?column[k+1]:texelFetch(pressure,blockTexel(b+ivec3(0,1,0)),0).x;
    v.xyz-=vec3(e-w,u-d,s-n)*(.5/CELL);
    if((f&1u)==0u)v.x=max(v.x,0.);
    if((f&2u)==0u)v.x=min(v.x,0.);
    if((f&4u)==0u)v.y=max(v.y,0.);
    if((f&16u)==0u)v.z=max(v.z,0.);
    if((f&32u)==0u)v.z=min(v.z,0.);
  }else if((f&128u)==0u){
    // Inside a wall: copy the flow along it, so air slides past.
    vec3 sum=vec3(0.);float count=0.;
    if((f&1u)!=0u&&c.x>0){sum+=texelFetch(velocity,px-ivec2(1,0),0).xyz;count++;}
    if((f&2u)!=0u&&c.x<N.x-1){sum+=texelFetch(velocity,px+ivec2(1,0),0).xyz;count++;}
    if((f&16u)!=0u&&c.z>0){sum+=texelFetch(velocity,px-ivec2(0,1),0).xyz;count++;}
    if((f&32u)!=0u&&c.z<N.z-1){sum+=texelFetch(velocity,px+ivec2(0,1),0).xyz;count++;}
    v.xyz=sum/max(count,1.);
  }
  color=v;
}
`
// Moves the contents by whole cells when the grid follows the action.
export const scrollShader=s=>gridGLSL(s)+`
uniform sampler2D velocity,density;
uniform ivec2 by;
layout(location=0) out vec4 newVelocity;
layout(location=1) out vec4 newDensity;
void main(){
  ivec3 c=cellAt(ivec2(gl_FragCoord.xy))+ivec3(by.x,0,by.y);
  bool kept=all(greaterThanEqual(c.xz,ivec2(0)))&&all(lessThan(c.xz,N.xz));
  newVelocity=kept?texelFetch(velocity,at(c),0):vec4(0.);
  newDensity=kept?texelFetch(density,at(c),0):vec4(0.);
}
`
// How far the air at each point has travelled since the last reset. The
// display subtracts this from the position before it reads the detail
// noise, so lumps move with the dust instead of swimming through it.
export const flowShader=(s,batch)=>gridGLSL(s)+`
uniform sampler2D velocity;
uniform sampler3D flow;
uniform float dt,keep;
uniform vec2 by;
const vec3 COARSE=vec3(N/2);
vec4 layer(int y){
  vec3 c=vec3(gl_FragCoord.x,float(y)+.5,gl_FragCoord.y);
  vec3 v=grid(velocity,c*2.).xyz;
  vec3 from=c+vec3(by.x,0.,by.y)*.5-v*(dt*.5/CELL);
  return vec4(textureLod(flow,(from/COARSE).xzy,0.).xyz*keep+v*dt,0.);
}
`+layeredMain(batch)
// The volume that everything on screen reads: density, soot, sunlight that
// gets through the cloud, and open sky above. Light marches through the
// previous volume, one frame old, because that one is already a 3D texture.
export const bakeShader=(s,batch)=>gridGLSL(s)+`
uniform sampler2D density;
uniform sampler3D before;
uniform vec3 sunStep;
uniform vec2 by;
float dustThere(vec3 c){
  vec3 q=(c+vec3(by.x,0.,by.y))/vec3(N);
  float r=textureLod(before,q.xzy,0.).r;
  return r*r*${DENSITY_RANGE.toFixed(1)};
}
vec4 layer(int y){
  ivec3 c=ivec3(int(gl_FragCoord.x),y,int(gl_FragCoord.y));
  if(any(equal(c.xz,ivec2(0)))||any(equal(c.xz,N.xz-1))||c.y>N.y-2)return vec4(0.,0.,1.,1.);
  vec4 d=max(texelFetch(density,at(c),0),0.);
  float total=d.x+d.y;
  vec3 p=vec3(c)+.5;
  float tau=0.,far=.7,part=1.;
  for(int i=0;i<9;i++){
    vec3 q=p+sunStep*(far+part*.5);
    if(!within(q))break;
    tau+=dustThere(q)*part;
    far+=part;part*=1.42;
  }
  float cover=dustThere(p+vec3(.9,1.6,-.6))*1.8+dustThere(p+vec3(-1.4,3.8,1.2))*2.8+
    dustThere(p+vec3(1.2,7.5,1.8))*4.6+dustThere(p+vec3(-1.,14.,-1.))*8.;
  return vec4(sqrt(min(total/${DENSITY_RANGE.toFixed(1)},1.)),d.y/max(total,1e-5),exp(-.25*tau*CELL),exp(-.16*cover*CELL));
}
`+layeredMain(batch)
// Dense spots in and right beside each block of 4 x 4 x 4 cells, zero only
// where there is none, so rays can leap through. A soft maximum: the largest
// value alone would jump from block to block and show as squares.
export const nearShader=batch=>`
uniform sampler3D volume;
uniform vec3 blocks;
vec4 layer(int y){
  vec3 c=vec3(gl_FragCoord.xy,float(y)+.5);
  float most=0.,sum=0.,total=0.;
  for(int i=0;i<27;i++){
    vec3 o=vec3(i%3-1,(i/3)%3-1,i/9-1)*.62;
    float r=textureLod(volume,(c+o)/blocks,0.).r,w=exp(-1.6*dot(o,o));
    most=max(most,r);
    r*=r;sum+=w*r*r*r;total+=w;
  }
  return vec4(most>.012?clamp(1.25*pow(sum/total,1./6.),.02,1.):0.);
}
`+layeredMain(batch)
