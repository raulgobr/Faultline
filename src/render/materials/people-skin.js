// Skin and eyes of the smooth bodies in people.js. Their pictures carry the
// face, the relief its wrinkles. What is finer than a millimetre comes from here.
// Where the eyes lie on the pictures, in pixels: see tools/people/atlas.py.
const EYES={sheet:[5120,2048],at:[640,1720],size:128,pad:3,count:6}

export const fleshGLSL=`
// The slope of the relief picture on this surface, without tangents in the
// file (Mikkelsen, 2010).
vec3 raised(vec3 n,vec2 slope){
  vec3 px=dFdx(w),py=dFdy(w),a=cross(py,n),b=cross(n,px);
  vec2 ux=dFdx(uv),uy=dFdy(uv);
  vec3 t=a*ux.x+b*uy.x,q=a*ux.y+b*uy.y;
  float k=inversesqrt(max(max(dot(t,t),dot(q,q)),1e-20));
  return normalize(n+(t*slope.x+q*slope.y)*k);
}
vec2 slopeOf(vec3 bump){return (bump.xy*255.-128.)/127.;}
void fleshSurface(inout Surface s,vec3 paint,vec3 bump,float px){
  // The authored tones are display colours. Real skin reflects between 4
  // and 55 percent, and dark skin keeps more red than its colour value says.
  vec3 c=vec3(.03,.022,.018)+dyed(paint)*vec3(.62,.6,.6);
  // Skin is red, so whatever is grey on it is hair. A beard is full of gaps and
  // shadow, and takes less light from the sun than a smooth cheek.
  float beard=smoothstep(.6,.84,c.b/c.r);
  c*=1.-.5*beard;
  float pale=smoothstep(.06,.4,luma(c)),fine=resolved(.0016,px),wide=resolved(.004,px);
  vec4 blush=grain3(local*vec3(17.,13.,17.)+seed*9.),pore=grain3(local*1150.),dots=grain3(local*430.);
  c*=mix(vec3(1.03,.97,.955),vec3(.985,1.005,1.015),smoothstep(.25,.7,blush.x));
  c*=1.+((pore.x-.5)*.16*fine+(dots.x-.5)*.10*wide)*vec3(.8,1.,1.05);
  // Down on the cheeks catches the light along the outline.
  float nv=clamp(dot(s.normal,V),0.,1.);
  s.albedo=min(c*(1.+.16*pale*sq(1.-nv)),vec3(.58));
  // The middle of the face shines a little, what lies deep in a pore does not.
  s.rough=clamp(.47+.07*(blush.x-.5)+(bump.b-.502)*.9-.05*(pore.x-.5)*fine,.24,.8);
  s.rough=mix(s.rough,.9,beard);
  // Nothing else may mirror this little: the light at the edge of a shadow
  // and the thermal mask know skin by it, see lighting.js and post-mask.js.
  s.f0=.028;
  if(stuff==OF_LIPS){s.rough=clamp(.36+(bump.b-.502)*.9,.16,.7);s.f0=.03;}
  else if(stuff==OF_NAIL)s.rough=.3;
  relief(s,pore.yzw*.05*fine+dots.yzw*.03*wide);
  // Rain runs down a face and leaves it shining.
  float wet=climate.z;
  if(wet>.02){
    vec4 bead=grain3(vec3(local.x*230.,local.y*150.,local.z*230.)+seed);
    float drop=smoothstep(.62,.8,bead.x)*wet*resolved(.006,px);
    relief(s,bead.yzw*.12*drop);
    s.rough=mix(s.rough,.14,max(drop,.45*wet));
    s.albedo*=1.-.12*wet;
  }
}
// The place on the front of an eyeball, -1 to 1 across, y up. z is 0 for
// whatever else is wet and shines like an eye.
vec3 onEye(){
  vec2 p=uv*vec2(${EYES.sheet.map(v=>v.toFixed(1))})-vec2(${EYES.at.map(v=>v.toFixed(1))});
  if(p.x<0.||p.y<0.||p.x>${(EYES.size*EYES.count).toFixed(1)}||p.y>${EYES.size.toFixed(1)})return vec3(0.);
  vec2 q=(mod(p,${EYES.size.toFixed(1)})-${EYES.pad.toFixed(1)})/${(EYES.size-2*EYES.pad).toFixed(1)}*2.-1.;
  return vec3(q.x,-q.y,1.);
}
void eyeSurface(inout Surface s,vec3 paint,vec3 bump){
  s.f0=.04;
  s.rough=.07;
  vec3 at=onEye();
  if(at.z==0.){
    // The rim of tears along the lids, and gums.
    s.albedo=clamp(toLinear(paint),vec3(.02),vec3(.7));
    s.rough=.12;
    return;
  }
  // The iris lies three millimetres below a clear dome: seen from the side it
  // moves away from the eye that looks at it.
  vec3 look=inPart(V);
  float r=length(at.xy),dome=1.-smoothstep(.36,.62,r);
  vec2 deep=-look.xy/max(look.z,.45)*.13*dome;
  vec2 q=uv+vec2(deep.x,-deep.y)*${((EYES.size-2*EYES.pad)/2).toFixed(1)}/vec2(${EYES.sheet.map(v=>v.toFixed(1))});
  vec3 c=toLinear(textureLod(wear,q,0.).rgb);
  // Light that enters on one side of the dome gathers on the other side of the
  // iris, which gives it its glow.
  vec3 light=inPart(sun);
  float ring=smoothstep(.16,.26,r)*(1.-smoothstep(.36,.47,r));
  c*=1.+ring*(.35+1.1*max(0.,-dot(normalize(at.xy+1e-4),light.xy)));
  // Lid and lashes shade the upper third of it.
  float lid=smoothstep(.62,-.02,at.y);
  s.albedo=clamp(c*mix(.42,1.,lid),vec3(.004),vec3(.75));
  s.ao=mix(.55,1.,lid);
  relief(s,vec3(-at.xy*dome*.55,0.));
  s.rough=mix(.1,.04,dome);
}
`
