// The paving of the new town: a PAVING part with a param of 2 is sawn stone in long
// slabs, 3 the same in small setts laid as fans of rows. The part brings the
// colour, unlike the flags of the island in paving.js. Clean, hardly cracked, and
// after rain it shines like a mirror.
export const plazaGLSL=`
void plazaSurface(inout Surface s,bool small){
  if(N.y<.5){graniteKerb(s,true);return;}
  vec2 p=w.xz;
  vec4 d=spread(p);
  float px=max(length(d.xy),length(d.zw));
  vec2 size=small?vec2(.3,.15):vec2(1.2,.6);
  // Every sixth course of the large slabs is a narrow one of a darker stone.
  float row=floor(p.y/size.y),shift=hash12(vec2(row,3.))*.6+.2;
  vec2 q=vec2(p.x/size.x+shift,p.y/size.y),cell=floor(q),f=(q-cell-.5)*size,rim=.5*size-abs(f);
  vec4 h=hash42(cell+floor(p/61.)*13.);
  vec4 broad=texture(turbulence,mat2(.0193,.0071,-.0071,.0193)*p),mid=texture(turbulence,mat2(.107,-.061,.061,.107)*p);
  vec4 fine=texture(turbulence,p*2.7);
  float resolve=1.-smoothstep(.25,.8,px/size.y),near=1.-smoothstep(.004,.02,px);
  float tone=mix(1.,mix(.84,1.12,h.x),resolve)*(1.+.24*(broad.r-.5)+.14*(mid.g-.5));
  // Crystals in the stone, seen from a few metres.
  float speck=(fine.a+fine.b-1.)*near;
  s.albedo=base*tone*(1.+.42*speck);
  s.albedo=mix(s.albedo,vec3(luma(s.albedo)),.25*h.y);
  s.albedo*=1.-.2*smoothstep(.55,.75,mid.b*.6+broad.g*.4);
  float joint=max(stripe(rim.x,.004,px),stripe(rim.y,.004,px));
  s.albedo=mix(s.albedo,base*.3,joint*.75);
  s.ao=1.-.4*joint;
  s.rough=clamp(.58+.2*(mid.r-.5)+.1*(h.z-.5)+.25*joint,.3,.95);
  vec2 slope=(h.zw-.5)*.008*resolve+(1.-smoothstep(.002,.01,rim))*sign(f)*.2*near*(1.-joint);
  s.normal=normalize(N+EAST*slope.x+SOUTH*slope.y);
  float wet=max(climate.z,drenched(p));
  if(wet<=0.)return;
  float depth=2.2*(broad.g-.5)+.9*(mid.g-.5)+1.6*wet-1.95+.3*joint;
  float soak=max(smoothstep(.5,.95,wet),smoothstep(-1.2+.5*wet,-.1,depth));
  flood(s,depth,soak*min(1.,wet*3.),.6,.4);
}
`
