// Granite setts of the old town: a PAVING part with a param of 1 or more is
// laid with small stones in shallow arcs between bands of pale slabs. They
// follow the world, not the blocks, so closed lanes have no kerbs in them.
export const settsGLSL=`
// Share of a pixel that lies in the joints between stones, d from the nearest
// one. A pixel wider than a stone sees the mean, so nothing changes from afar.
float settJoint(float d,float halfWidth,float px,float pitch){return stripe(d,halfWidth,min(px,pitch));}
void settsSurface(inout Surface s){
  vec2 p=w.xz;
  vec4 d=spread(p);
  vec2 px=max(abs(d.xy)+abs(d.zw),vec2(1e-4));
  float wide=max(px.x,px.y);
  if(N.y<.5){s.albedo=vec3(.2,.187,.168);s.rough=.85;return;}
  vec4 broad=texture(turbulence,mat2(.0193,.0071,-.0071,.0193)*p);
  vec4 mid=texture(turbulence,mat2(.107,-.061,.061,.107)*p);
  vec4 fine=texture(turbulence,mat2(.61,.23,-.23,.61)*p);
  // Arcs of 1.7 m, each laid by a hand of its own.
  const vec2 stone=vec2(.142,.118);
  float lane=p.x/1.7,arc=floor(lane),across=(lane-arc-.5)*1.7;
  float y=p.y+.36*across*across+.013*(fine.r-.5),rows=px.y+.72*abs(across)*px.x;
  float row=floor(y/stone.y),shift=hash12(vec2(row,arc*3.7+1.3)),col=across/stone.x+shift;
  vec2 f=vec2(fract(col)-.5,fract(y/stone.y)-.5)*stone,room=.5*stone-abs(f);
  vec4 h=hash42(vec2(floor(col)+arc*31.,row));
  float cusp=.85-abs(across),near=1.-smoothstep(.014,.05,max(px.x,rows));
  float known=1.-smoothstep(.6,2.,max(px.x/stone.x,rows/stone.y));
  // Close by, corners are knocked off and no stone fills its place exactly.
  float gap=min(min(room.x,room.y),(room.x+room.y)*.72-.012)-.0035-.005*h.w;
  float far=(1.-settJoint(room.x,.0066,px.x,stone.x))*(1.-settJoint(room.y,.0066,rows,stone.y))*(1.-settJoint(cusp,.009,px.x,1.7));
  float body=mix(far,1.-inside(min(gap,cusp-.004),wide),near);
  vec3 granite=mix(vec3(.196,.174,.146),vec3(.324,.288,.238),h.x);
  granite=mix(granite,h.y<.5?vec3(.262,.208,.17):vec3(.194,.191,.184),step(.82,h.z));
  granite=mix(vec3(.255,.227,.19),granite,known);
  float hand=hash12(vec2(arc,floor(y/2.6))+7.7)-.5,wear=smoothstep(.45,.7,broad.g*.6+mid.r*.4);
  granite*=(1.+.15*hand*(1.-smoothstep(.5,1.6,wide)))*(1.+.24*(broad.r-.5)+.22*(mid.r-.5)+.5*(fine.a-.5)*near)*(1.+.08*wear);
  vec3 soil=mix(vec3(.052,.046,.038),vec3(.05,.062,.026),smoothstep(.52,.66,mid.b));
  s.albedo=mix(soil,granite,body);
  // Bands of dressed slabs divide the squares into fields of 7.2 m.
  vec2 grid=(fract(p/7.2+.5)-.5)*7.2,edge=vec2(stripe(grid.x,.21,min(px.x,7.2)),stripe(grid.y,.21,min(px.y,7.2)));
  bool upright=edge.x>edge.y;
  float slab=upright?p.y:p.x,seam=settJoint((.5-abs(fract(slab/.9)-.5))*.9,.006,upright?px.y:px.x,.9),band_=max(edge.x,edge.y);
  vec3 pale=vec3(.375,.338,.28)*(.9+.2*hash12(vec2(floor(slab/.9),floor((upright?p.x:p.y)/7.2+.5))))*(1.+.3*(mid.r-.5)+.24*(fine.a-.5)*near);
  s.albedo=mix(s.albedo,mix(pale,soil,seam),band_);
  s.rough=mix(mix(.95,mix(.74,.58,wear),body),.7,band_);
  s.ao=mix(mix(.55,1.,body),1.,band_);
  vec2 pillow=(1.-smoothstep(.0,.045,room))*sign(f)+(h.xy-.5)*.16;
  vec2 slope=pillow*.62*near*body*(1.-band_)+(fine.gb-.5)*.09*near;
  s.albedo*=1.-.16*smoothstep(.56,.72,mid.g*.62+fine.a*.2+broad.b*.18);
  vec4 leaf=litter(p,.05*smoothstep(.5,.7,broad.a),wide);
  s.albedo=mix(s.albedo,leaf.rgb,leaf.a);
  s.normal=normalize(N+EAST*slope.x+SOUTH*slope.y);
  if(climate.z<=0.)return;
  // Rain fills the joints first and shines on the worn heads.
  float wet=climate.z,low=2.2*(broad.g-.5)+1.4*(mid.g-.5),depth=low+1.6*wet-2.05+.4*(1.-body);
  float soak=max(smoothstep(.55,1.,wet),smoothstep(-1.3+.5*wet,-.1,depth));
  flood(s,depth,soak*min(1.,wet*3.),.52,.46);
}
`
