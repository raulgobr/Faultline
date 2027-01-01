import {KIND} from '../glsl.js'
import {forestSway} from './forest.js'

// Leaves (material 9) and bark (27). The sprites of canopy.webp carry the
// colour of the leaves, the tint of a tree is a pale filter over them.

// Vertex stage. The crown leans with the gusts, boughs swing against each
// other and leaves flutter. Every term is a smooth function of position, so
// vertices that share a place stay together.
export const leafSway=forestSway+`
void swayLeaf(bool wood){
  if(!wood&&seed>=8.){swayForest();return;}
  float high=clamp(position.y+.5,0.,1.),reach=min(1.,2.*length(position.xz)),hold=1.;
  if(wood){
    // Grown wood follows the same gusts, or the twigs would part from their
    // leaves. The crown begins at a fifth of its height and is a little wider.
    hold=smoothstep(.04,.34,high);
    high=clamp((high-.21)/.83,0.,1.);
    reach*=.92;
  }else{
    local.z*=dimensions.x;   // depth is stored relative to the width
    w=center.xyz+turn(local);
    if(seed>2.)uv.x=1.-uv.x;
  }
  vec3 still=w;
  float gust=.6+.4*sin(time*.53-dot(w.xz,vec2(.031,.022)))*sin(time*.19+1.3);
  float bough=sin(time*1.71+dot(w,vec3(.83,.51,.67)))+.45*sin(time*2.93-dot(w,vec3(1.31,.7,-.95)));
  float leaf=sin(time*7.3+dot(w,vec3(6.7,8.1,5.9)));
  vec2 push=vec2(.90,.43)*(.05*high*high*gust+(.012+.045*reach)*bough*gust)+vec2(-.43,.90)*.02*reach*bough;
  w.xz+=push*(.5+.5*high);
  w.y+=(.02*bough*reach+.011*leaf)*gust;
  // In a storm the crowns lean over and thrash, in the gusts of weather.js.
  if(hour.y>0.){
    float gale=smoothstep(.08,.92,.5+.25*sin(time*.43)+.21*sin(time*1.13+1.7)+.12*sin(time*2.39+.4));
    float thrash=sin(time*3.7+dot(w,vec3(.71,.43,.57)))+.6*sin(time*6.1-dot(w,vec3(1.13,.61,-.87)));
    vec2 away=vec2(.963,-.271)*(high*(.10+.34*gale)+.055*thrash*(.25+reach)*(.35+gale))
      +vec2(.271,.963)*(.05*thrash*reach*(.3+gale));
    w.xz+=away*(hour.y*(.35+.65*high));
    w.y+=hour.y*(.04*thrash*reach-.09*gale*high)*(.4+gale);
  }
  // The great explosion: a tree of the city is about eight metres high.
  if(shock.w>0.)w.xz+=frontWind(still.xz)*8.*high*(.35+.65*high);
  w=mix(still,w,hold);
}
`

export const mipGLSL=`
// Mip level that a picture of the given size is read at.
float mipOf(vec2 st,vec2 texels){
  vec2 a=dFdx(st)*texels,b=dFdy(st)*texels;
  return max(0.,.5*log2(max(max(dot(a,a),dot(b,b)),1e-8)));
}
`
export const foliageGLSL=`
void leafSurface(inout Surface s){
  if(seed>=8.){needleSurface(s);return;}
  vec4 leaf=texture(leaves,uv);
  // A fixed threshold keeps the share of leaf down to sprites of a few
  // pixels. Below that a sprite turns into one block or into nothing. There
  // the filtered alpha is the true share: noise turns it into coverage.
  float level=mipOf(uv,vec2(textureSize(leaves,0)));
  float grainy=ign(gl_FragCoord.xy,quality>.5?frameIndex:0.);
  // A card seen from its edge is a streak of squeezed leaves: it thins out
  // instead, and those behind it that face the eye fill the place.
  float edge=abs(dot(normalize(cross(dFdx(w),dFdy(w))),V));
  // Small pictures lose leaf to the gaps between them: that is given back.
  float cover=leaf.a*smoothstep(0.,.3,edge)*(1.+.22*min(level,4.));
  if(cover<mix(.45,.04+.92*grainy,smoothstep(3.5,5.5,level)))discard;

  vec3 photo=toLinear(leaf.rgb);
  // Dark parts of a sprite hang in the shade of the bright ones.
  float pit=smoothstep(.02,.16,luma(photo));
  s.ao=mix(.58,1.,pit);   // crowns bring the shade of their inside with them, see flora-grow.js

  // Trees differ, and so do the boughs of one tree: young leaves are paler
  // and yellower, old ones duller.
  float bough=noise2(local.xz*.95+local.y*.71+seed*13.7),tree=hash12(vec2(seed*57.,floor(base.g*977.)));
  vec3 c=photo*base*(2.2*(.80+.40*bough)*(.88+.24*tree));
  c*=mix(vec3(.93,1.,1.06),vec3(1.16,1.05,.80),smoothstep(.25,.95,bough*.65+tree*.45));
  // The underside is paler and duller, with the veins standing out.
  if(!gl_FrontFacing&&level<4.)c=mix(c,luma(c)*vec3(1.02,1.16,.74),.38)*1.16;
  s.albedo=min(c,vec3(.30,.32,.20));

  // Single leaves tilt away from the bough and break up the sheen.
  vec2 tilt=texture(turbulence,uv*vec2(3.1,4.7)).ba-.5;
  vec3 facing=normalize(basisAround(normalize(n))*vec3(tilt*mix(1.5,.4,smoothstep(1.,4.,level)),1.));
  // A crown normal can point away from the eye. A leaf that you see cannot:
  // edge-on it would mirror the whole sky.
  s.normal=normalize(facing+V*max(0.,.38-dot(facing,V)));
  // From afar the blades point every way: the sheen spreads out and fades.
  float mixed=smoothstep(.5,4.,level);
  s.rough=mix(mix(gl_FrontFacing?.44:.66,.32,climate.z)+.12*(1.-pit),.85,mixed);
  s.f0=mix(.036,.008,mixed);
  s.kind=${KIND.LEAF};
}

// Directions of growing uv on the surface, from the screen derivatives.
void grain(vec2 st,out vec3 along,out vec3 up){
  vec3 px=dFdx(w),py=dFdy(w);
  vec2 ux=dFdx(st),uy=dFdy(st);
  float turn=ux.x*uy.y-uy.x*ux.y<0.?-1.:1.;
  along=normalize((px*uy.y-py*ux.y)*turn+1e-9);
  up=normalize((py*ux.x-px*uy.x)*turn+1e-9);
}
// Clipped ground cover and turned soil in the raised planters.
void bedSurface(inout Surface s){
  if(base.g>base.r){
    vec4 a=texture(turbulence,plane*.31),b=texture(turbulence,plane.yx*1.13+.3);
    float tuft=a.b*.4+b.g*.35+b.a*.25,deep=smoothstep(.30,.62,tuft);
    s.albedo=mix(vec3(.018,.026,.010),vec3(.050,.084,.026),deep)*(.8+.5*a.g);
    s.albedo*=mix(vec3(1.),vec3(1.35,1.1,.8),smoothstep(.55,.75,a.r)*.7);
    mat3 t=basisAround(N);
    s.normal=normalize(t*vec3((b.ga-.5)*1.5+(a.ba-.5)*.7,1.));
    s.ao=.45+.55*deep;
    s.rough=.68;
    s.kind=${KIND.LEAF};
    return;
  }
  mat3 t=basisAround(N);
  pbr(s,SOIL,plane*.7,t[0],t[1],1.);
  s.albedo*=mix(1.,.62,climate.z);
}
// What the saw left on a pruned branch: rings, a dark heart and a crack or two.
void cutWood(inout Surface s,float r,float turn){
  float ring=.5+.5*sin(r*46.+2.*sin(turn*12.566)),crack=smoothstep(.93,.99,sin(turn*25.13+2.6*r));
  s.albedo=mix(vec3(.30,.21,.125),vec3(.20,.13,.075),ring*.6)*mix(.45,1.,smoothstep(.05,.4,r))*mix(1.,.72,smoothstep(.8,1.,r));
  s.albedo*=1.-.6*crack*smoothstep(.2,.6,r);
  s.rough=.8;
}
// Plane trees shed their bark in plates. The old one is grey and brown, under
// it lie olive, and cream where a plate has only just gone.
float plates(vec2 at){
  vec4 a=texture(turbulence,at*vec2(1.,.33)),b=texture(turbulence,at*vec2(1.,.71)+.37);
  return a.g*.45+a.b*.33+b.b*.28-.06*b.a;
}
void planeBark(inout Surface s,float climb,vec3 along,vec3 up){
  vec2 at=vec2(uv.x,climb*.62+seed*3.7);
  float h=plates(at),e=.006;
  vec2 slope=vec2(plates(at+vec2(e,0.))-h,plates(at+vec2(0.,e))-h);
  float fine=texture(turbulence,at*vec2(3.,2.3)).a;
  // Fresh plates grow with height: the foot keeps its rough old bark.
  float shed=mix(-.12,.05,smoothstep(.2,3.2,climb))+.05*(fine-.5);
  float cream=smoothstep(.500,.512,h+shed-.035),olive=smoothstep(.500,.512,h+shed+.045);
  vec3 old=mix(vec3(.155,.130,.100),vec3(.225,.200,.165),fine),green=mix(vec3(.245,.245,.150),vec3(.30,.285,.19),fine);
  s.albedo=mix(mix(old,green,olive),mix(vec3(.50,.465,.33),vec3(.58,.545,.42),fine),cream);
  // Every plate stands a few millimetres above the wood that lost its own.
  float step1=smoothstep(.484,.500,h+shed-.035)*(1.-smoothstep(.500,.516,h+shed-.035));
  float step2=smoothstep(.484,.500,h+shed+.045)*(1.-smoothstep(.500,.516,h+shed+.045));
  s.ao*=1.-.35*max(step1,step2);
  s.albedo*=1.-.30*max(step1,step2);
  bump(s,slope*(step1+step2)*30.,along,up);
  s.rough=mix(.86,.62,cream);
}
// Pear bark is dark and tight, with rows of pale pores that run round the stem.
void ringedBark(inout Surface s,float climb,vec3 along,vec3 up){
  vec4 t=texture(turbulence,vec2(uv.x*2.,climb*.9+seed));
  vec2 at=vec2(uv.x*4.,climb*26.+1.6*t.b);
  float row=floor(at.y),slot=hash12(vec2(row,3.7)),x=at.x+slot*7.;
  float pore=smoothstep(.34,.20,abs(fract(x)-.5)-.18*hash12(vec2(row,floor(x))))*smoothstep(.42,.18,abs(fract(at.y)-.5))*step(.45,slot);
  s.albedo=mix(vec3(.105,.078,.060),vec3(.165,.128,.100),t.a*.6+t.b*.4);
  s.albedo=mix(s.albedo,vec3(.33,.27,.21),pore*.75);
  s.rough=mix(.55,.8,t.a);
  bump(s,vec2(0.,(fract(at.y)-.5)*pore*1.6),along,up);
}
void barkSurface(inout Surface s){
  if(uv.x>2.){cutWood(s,uv.x-3.,uv.y);return;}
  if(size.y<.6&&size.x>.6){bedSurface(s);return;}
  // Rods map their height to 0..1, grown trunks carry 0.31 per metre.
  bool rod=size.x<.62;
  float climb=rod?uv.y*size.y:uv.y/.31;
  vec2 st=vec2(uv.x*2.,climb*1.45+seed);
  vec3 along,up;
  grain(st,along,up);
  if(abs(face.y)>.95&&rod){along=vec3(1.,0.,0.);up=vec3(0.,0.,1.);}
  s.rough=.9;
  // The number of a tree is its species and one, see tree() in flora.js.
  int kind=int(seed);
  if(kind==1)planeBark(s,climb,along,up);
  else if(kind==5)ringedBark(s,climb,along,up);
  else{
    // Oak is cut deep, locust deeper, linden and ginkgo in finer strands.
    vec2 cut=kind==3?vec2(1.,.62):kind==2?vec2(1.,.5):kind==6?vec2(2.,1.1):vec2(1.);
    pbr(s,BARK,vec2(st.x*cut.x,st.y*cut.y),along,up,kind==3||kind==2?1.6:1.15);
  }
  // A seam in the noise would run up the stem, so it comes from the tiled picture.
  vec4 broad=texture(turbulence,vec2(uv.x*2.,climb*.21+seed*.7)),small=texture(turbulence,vec2(uv.x*4.,climb*1.3+seed));
  float wide=clamp((broad.b-.5)*1.7+.5,0.,1.),fine=clamp((small.a-.5)*1.7+.5,0.,1.);
  // Street trees collect soot low down, moss on the damp north side and
  // splashed soil at the foot.
  float foot=1.-smoothstep(.1,1.1,w.y-.22+.5*(wide-.5));
  float damp=smoothstep(.52,.80,wide*.55+fine*.20-.22*N.z+.20*N.y+.22*foot)*(1.-smoothstep(1.2,4.2,w.y));
  s.albedo*=.85+.3*wide;
  s.albedo=mix(s.albedo,s.albedo*vec3(.55,.48,.40),foot*.8);
  s.albedo=mix(s.albedo,vec3(.042,.062,.018)*(.7+.7*fine),damp*.75);
  s.albedo*=mix(1.,.66,climate.z);
  s.rough=clamp(mix(s.rough,.95,damp)-.22*climate.z,.35,1.);
  s.f0=.035;
}
`
