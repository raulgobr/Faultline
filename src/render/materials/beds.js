import {PLANT_REACH} from '../../game/greens.js'

// Beds and lanterns of the old town. A GRASS part with a param of 1 is a bed of
// flowers in its colour, with 2 a strip of vegetables with leaves in it.
export const bedsGLSL=`
void bedSurface(inout Surface s,bool crop){
  vec2 p=w.xz;
  vec4 d=spread(p);
  float px=max(length(d.xy),length(d.zw)),pitch=crop?.46:.31;
  vec4 mid=texture(turbulence,p*.19),fine=texture(turbulence,p*mat2(1.7,.6,-.6,1.7));
  if(N.y<.5){s.albedo=vec3(.07,.05,.034)*(.7+.6*fine.r);s.rough=.95;return;}
  Grain earth=still(SOIL,p,.8,d);
  // Plants stand in rows along the bed. From afar only their share is left.
  float at=(size.x>size.z?local.z:local.x)/pitch,near=1.-smoothstep(.03,.11,px);
  float ridge=1.-2.*abs(fract(at)-.5);
  float plant=mix(crop?.62:.8,smoothstep(crop?.2:.05,crop?.52:.3,ridge+(fine.r-.5)*1.3),1.-smoothstep(.1,.3,px/pitch));
  // Near the eye real plants stand in the bed, see game/meadow.js.
  float reach=quality>1.5?${PLANT_REACH[2]}.:quality>.5?${PLANT_REACH[1]}.:${PLANT_REACH[0]}.;
  plant*=smoothstep(reach-2.,reach+.5,dist);
  vec2 g=p/.085,c=floor(g);
  vec4 h=hash42(c);
  float bloom=inside(length(fract(g)-.22-.56*h.xy)*.085-.017-.018*h.z,px)*step(crop?2.:.3,h.w);
  bloom=mix(crop?0.:.34,bloom,near)*plant;
  vec3 soil=vec3(.074,.052,.035)*(.75+.5*fine.g)*earth.tone,leaf=(crop?base*.62:vec3(.05,.086,.026))*(.55+.5*ridge*near+.45*(1.-near))*(.8+.4*fine.b);
  s.albedo=mix(mix(soil,leaf,plant),base*(.75+.45*h.x*near+.22*(1.-near)),bloom)*(1.+.3*(mid.r-.5));
  s.rough=mix(.95,.82,plant);
  s.ao=mix(.72,1.,plant*ridge);
  s.normal=normalize(N+(EAST*(fine.g-.5)+SOUTH*(fine.b-.5))*.9*plant*near+(EAST*earth.slope.x+SOUTH*earth.slope.y)*(1.-plant));
}
// A lantern of paper on hoops: a GLOW part with a param of 7. Its lamp shows as
// a warm belly. By day it is hardly more than a red ball in the sun.
void paperSurface(inout Surface s){
  float px=pixelSize(),y=local.y/size.y,dusk=max(climate.x,climate.y*.55);
  float hoop=abs(fract(y*8.)-.5)*2.,fold=mix(.5,smoothstep(.0,.45,1.-hoop),resolved(size.y*.125,px));
  float belly=clamp(dot(N,V),0.,1.)*(1.-1.5*abs(y));
  s.rough=.72;
  s.albedo=base*(.62+.5*fold);
  vec3 flame=mix(base,vec3(1.,.3,.05),.5*belly*belly);
  s.emit=flame*(.4+.9*belly)*(.72+.42*fold)*mix(.75,4.4,dusk)*lampLevel();
  if(mover<.5)s.emit*=mix(.01,1.,mains(w.xz));
}
`
