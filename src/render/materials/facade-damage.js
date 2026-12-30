// Shock, fire and dust. A pane next to a breach is cracked, holed or gone,
// the wall is torn back to its concrete, and everything near it is sooty.
export const facadeDamageGLSL=`
struct Crack{float hole,line;vec2 bend;};
// g: metres from the centre of the pane. chance: share of panes that suffer.
// Cracks run out from the point of impact, and rings join them. The hole
// follows the same shards, so its edge has their points.
Crack crackedPane(vec2 g,vec2 size,vec2 own,float chance,float h){
  Crack c=Crack(0.,0.,vec2(0.));
  vec2 dice=hash22(own+17.3);
  if(dice.x>chance)return c;
  vec2 origin=(hash22(own+4.4)-.5)*size*.6,o=g-origin;
  float r=length(o),count=8.+floor(7.*dice.y),turn=(atan(o.y,o.x)/6.2831853+.5)*count;
  float shard=floor(turn),key=own.x*3.7+own.y*.61,f=turn-shard;
  float here=hash12(vec2(shard,key)),next=hash12(vec2(mod(shard+1.,count),key));
  // How far the frame is in this direction, and how much of that has fallen out.
  vec2 way=o/max(r,1e-3),room=(.5*size-origin*sign(way))/max(abs(way),1e-3);
  float gone=dice.x<chance*.62?.98:.22,edge=min(room.x,room.y)*gone*mix(.62+.4*here,.62+.4*next,f);
  c.hole=over(edge-r,h);
  float q=r/max(edge,.05),ring=floor(log2(max(q,1.))*1.6);
  float spoke=min(f,1.-f)/count*6.2831853*r;
  float arc=abs(fract(log2(max(q,1.))*1.6)-.02)*edge*.6;
  c.line=max(band(spoke,.0035,h),band(arc,.003,h)*step(.4,hash12(vec2(shard,ring+key))));
  c.line=max(c.line,band(r-edge,.006,h))*(1.-c.hole);
  c.bend=(hash22(vec2(shard+ring*31.,key))-.5)*.07;
  return c;
}
// Metres from the edge that took the shock. Windows that were shot out (5)
// suffer all over the panel, and the wall around them keeps its edges.
float breachDistance(Site a,vec2 at){
  if(a.damage<.5)return 99.;
  if(a.damage>4.5)return .35;
  return a.damage<1.5?at.x:a.damage<2.5?a.width-at.x:a.damage<3.5?at.y:4.-at.y;
}
// Tears the finished layers back to rough concrete along the breached edge.
void tearEdge(inout Surface s,inout vec3 emit,Site a,vec2 at,vec2 hm){
  if(a.damage>4.5)return;
  float d=breachDistance(a,at),h=max(hm.x,hm.y);
  vec2 q=at+a.bay*vec2(1.7,.9)+a.level*vec2(.3,2.3);
  float rough=noise2(q*1.6)*.6+noise2(q*5.3)*.28+noise2(q*17.)*.12;
  // Between floors a glass tower has no concrete to tear, only bent metal.
  bool sash=a.damage<2.5&&(a.family==CURTAIN||a.family==STEEL)&&a.level>.5&&at.y>.3&&at.y<3.7;
  float reach=(.06+1.05*rough*rough)*(sash?.35:1.),torn_=over(reach-d,h);
  // Cracks leave the broken edge and fade out within a bay.
  float vein=abs(noise2(q*1.15+7.)-.5)+.12*abs(noise2(q*6.)-.5);
  float crack=band(vein,.012,max(h*1.15,.004))*(1.-smoothstep(.3,2.4,d));
  float soot=(1.-smoothstep(.1,2.8,d+1.6*(noise2(q*.9+3.)-.5)))*.72;
  s.albedo*=(1.-.8*soot)*(1.-.6*crack);
  s.f0*=1.-.6*soot;
  s.rough=mix(s.rough,.8,soot*.8);
  emit*=1.-.7*soot;
  if(torn_<.002)return;
  Surface m=Surface(vec3(.3,.285,.26),.92,0.,.04,N,vec3(0.),1.,s.kind);
  pbr(m,CONCRETE_ROUGH,a.metres*1.25,a.along,a.up,1.);
  // The torn face leans into the hole. Bent bars stick out of it.
  float depth=clamp((reach-d)/max(reach,.05),0.,1.);
  float bar=a.damage<2.5?at.y:at.x;
  float steel=share(bar/.24,.075,h/.24)*step(.25,hash12(vec2(floor(bar/.24+.5),a.bay)))*(1.-smoothstep(.01,.05,h));
  m.albedo=mix(m.albedo*mix(1.1,.35,depth),vec3(.09,.045,.026),steel);
  m.rough=mix(m.rough,.7,steel);
  if(sash)m.albedo=vec3(.07,.072,.075)*(.5+rough);
  m.ao=mix(.9,.55,depth);
  s.albedo=mix(s.albedo,m.albedo,torn_);
  s.normal=normalize(mix(s.normal,m.normal,torn_));
  s.f0=mix(s.f0,m.f0,torn_);
  s.rough=mix(s.rough,m.rough,torn_);
  s.ao=mix(s.ao,m.ao,torn_);
  emit*=1.-torn_;
}

// Powder that settled on this wall, and scorched ground in front of it. The
// map holds the ground in one bank per island and the walls in 16 slices.
vec2 historyBank(vec2 at){return vec2(at.x,(at.y+(w.z< -349.?1.:0.))*.5);}
void settleDust(inout Surface s,inout vec3 emit,Site a){
  if(a.released||mover>.5)return;
  vec2 ground=(w.xz+vec2(0.,w.z< -349.?600.:0.))/512.+.5;
  if(max(abs(ground.x-.5),abs(ground.y-.5))>.48)return;
  float l=clamp((w.y-2.)*.125,0.,15.);
  vec2 at=ground+N.xz*.002,field=mix(powderSlice(at,floor(l)),powderSlice(at,ceil(l)),fract(l));
  float scorch=w.y<9.?textureLod(historyMap,historyBank(ground+N.xz*.003),0.).r*exp(-.32*w.y):0.;
  if(field.x+scorch<.006)return;
  float angle=(field.y-.5)*6.2831853,facing=clamp(-dot(N.xz,vec2(cos(angle),sin(angle))),0.,1.);
  float grain=texture(turbulence,a.metres*vec2(.21,.13)).g;
  float powder=clamp(field.x*(.19+.68*facing)*(.7+.9*grain),0.,.9);
  float soot=clamp(scorch*(.6+.9*grain),0.,.85);
  s.albedo=mix(s.albedo*(1.-.85*soot),vec3(.36,.335,.3),powder);
  s.f0=mix(s.f0,.04,max(powder,soot));
  s.rough=mix(s.rough,.9,max(powder,.8*soot));
  emit*=(1.-powder)*(1.-.8*soot);
}
`
