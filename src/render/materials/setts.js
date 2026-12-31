// Granite setts of the old town: a PAVING part with a param of 1 or more is
// laid with small stones in shallow arcs, the way hand-laid lanes are. They
// follow the world, not the 56 m blocks, so closed lanes have no kerbs in them.
export const settsGLSL=`
void settsSurface(inout Surface s){
  vec2 p=w.xz;
  vec4 d=spread(p);
  float px=max(length(d.xy),length(d.zw));
  if(N.y<.5){s.albedo=vec3(.2,.187,.168);s.rough=.85;return;}
  vec4 broad=texture(turbulence,mat2(.0193,.0071,-.0071,.0193)*p);
  vec4 mid=texture(turbulence,mat2(.107,-.061,.061,.107)*p);
  vec4 fine=texture(turbulence,mat2(.61,.23,-.23,.61)*p);
  // Arcs of 1.7 m, each with a stone row of its own where two of them meet.
  const vec2 stone=vec2(.142,.118);
  float lane=p.x/1.7,arc=floor(lane),across=(lane-arc-.5)*1.7;
  float y=p.y+.36*across*across+.013*(fine.r-.5);
  float row=floor(y/stone.y),shift=hash12(vec2(row,arc*3.7+1.3));
  float col=across/stone.x+shift;
  vec2 cell=vec2(floor(col)+arc*31.,row),f=vec2(fract(col)-.5,fract(y/stone.y)-.5)*stone;
  vec4 h=hash42(cell);
  vec2 room=.5*stone-abs(f);
  float cusp=.85-abs(across),near=1.-smoothstep(.012,.045,px),known=1.-smoothstep(.035,.1,px);
  // Corners are knocked off, and no stone fills its place exactly.
  float gap=min(min(room.x,room.y),(room.x+room.y)*.72-.012)-.0035-.005*h.w;
  float body=mix(.84,1.-inside(min(gap,cusp-.004),px),known);
  vec3 granite=mix(vec3(.19,.178,.162),vec3(.315,.292,.258),h.x);
  granite=mix(granite,h.y<.5?vec3(.27,.205,.165):vec3(.165,.172,.18),step(.78,h.z));
  granite=mix(vec3(.252,.233,.207),granite,known);
  float wear=smoothstep(.45,.7,broad.g*.6+mid.r*.4);
  granite*=(1.+.5*(broad.r-.5)+.34*(mid.r-.5)+.5*(fine.a-.5)*near)*(1.+.1*wear);
  vec3 soil=mix(vec3(.052,.046,.038),vec3(.05,.062,.026),smoothstep(.52,.66,mid.b));
  s.albedo=mix(soil,granite,body);
  s.rough=mix(.95,mix(.74,.56,wear),body);
  s.ao=mix(.55,1.,body);
  vec2 pillow=(1.-smoothstep(.0,.045,room))*sign(f)+(h.xy-.5)*.16;
  vec2 slope=pillow*.62*near*body+(fine.gb-.5)*.09*near;
  s.albedo*=1.-.24*smoothstep(.56,.72,mid.g*.62+fine.a*.2+broad.b*.18);
  vec4 leaf=litter(p,.05*smoothstep(.5,.7,broad.a),px);
  s.albedo=mix(s.albedo,leaf.rgb,leaf.a);
  s.normal=normalize(N+EAST*slope.x+SOUTH*slope.y);
  if(climate.z<=0.)return;
  // Rain fills the joints first and shines on the worn heads.
  float wet=climate.z,low=2.2*(broad.g-.5)+1.4*(mid.g-.5),depth=low+1.6*wet-2.05+.4*(1.-body);
  float soak=max(smoothstep(.55,1.,wet),smoothstep(-1.3+.5*wet,-.1,depth));
  flood(s,depth,soak*min(1.,wet*3.),.52,.46);
}
`
