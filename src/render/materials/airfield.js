import {fieldPlanGLSL} from './airfield-plan.js'

// The open ground of an airfield. The road shader lays lanes, trenches and
// covers on the lattice of the streets, which has no place here. A road part
// with param 41 is the runway, 42 a taxiway or any other open asphalt, 43 the
// concrete slabs of an apron. The large airport is one layer with param 44, see
// airfield-ground.js.
export const airfieldGLSL=fieldPlanGLSL+`
bool openField(){return seed>40.5&&seed<43.5;}
// Strips of the paver from east to west, far away from any kerb or lane.
Lane fieldLane(vec2 p,vec4 d){
  Lane l;
  l.at=vec2(p.y,p.x);
  l.px=max(vec2(length(d.yw),length(d.xz)),1e-4);
  l.edge=4.1;l.other=40.;l.s=0.;l.run=-28.;l.straight=1.;
  l.block=vec2(31.,floor(p.x/84.));
  return l;
}
// Black streaks where tyres touch the runway, 740 m south of the plaza.
float runwayRubber(vec2 p){
  float across=abs(p.y-740.),left=280.-abs(p.x);
  float zone=smoothstep(36.,112.,left)*(1.-smoothstep(150.,268.,left));
  if(zone<=0.||across>19.)return 0.;
  float t=dot(texture(turbulence,vec2(p.x*.0031,p.y*.17)).rg,vec2(.6,.4))
    +.35*(texture(turbulence,vec2(p.x*.011,p.y*.61)).b-.5);
  float tracks=exp(-sq((across-3.7)/2.1))+.42*exp(-sq(across/7.5));
  return clamp(zone*tracks*smoothstep(.3,.66,t)*1.2,0.,.9);
}
// Slabs of 7.5 m, each poured on a day of its own, with sealed joints. The value oily is the
// share of kerosene and oil that the engines above have left.
void slabWear(inout Street r,vec2 p,vec4 d,float px,float oily){
  vec2 slab=p/7.5+vec2(.5,.13),cell=floor(slab),q=abs(fract(slab)-.5);
  vec4 h=hash42(cell);
  Grain g=grain(CONCRETE_ROUGH,p,2.6,1.6,d);
  float rim=(.5-max(q.x,q.y))*7.5,patchy=1.+.4*(r.mid.r-.5)+.22*(r.mid.g-.5);
  r.albedo=vec3(.345,.335,.31)*(.90+.17*h.x+.1*step(.94,h.z))*patchy*mix(vec3(1.),g.tone,.75);
  r.slope=g.slope*.6;
  r.rough=clamp(g.rough+.12,.6,1.);
  r.ao=1.;
  r.low=1.4*(r.mid.r-.5)+.8*(h.y-.5);
  // Dust along the joints.
  float oil=smoothstep(.57,.74,r.mid.r*.5+r.mid.b*.5)*.55*oily;
  r.albedo*=(1.-.5*oil)*(1.-.22*exp(-rim*7.));
  r.rough-=.2*oil;
  float joint=inside(rim-.014,px);
  r.albedo=mix(r.albedo,vec3(.022,.021,.02),joint*.9);
  r.rough=mix(r.rough,.5,joint);
}
void fieldWear(inout Street r,vec2 p,vec4 d){
  float px=max(length(d.xy),length(d.zw));
  if(seed>42.5){slabWear(r,p,d,px,1.);return;}
  // Seams between the strips of the paver.
  float seam=(.5-abs(fract(p.y/3.52)-.5))*3.52;
  r.albedo*=1.-.5*inside(seam-.012,px);
  if(seed>41.5)return;
  float rubber=runwayRubber(p);
  r.albedo=mix(r.albedo*.92,vec3(.0165,.016,.0165),rubber);
  r.rough=mix(r.rough,.6,rubber);
  // Fine grooves across the runway lead the rain to its sides.
  float groove=stripe(fract(p.x/.05)*.05-.025,.005,px)*(1.-smoothstep(.006,.02,px));
  r.albedo*=1.-.45*groove;
  r.low-=.35;
}
`
