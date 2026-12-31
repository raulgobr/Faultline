import {SHOWN} from '../../game/car-dents.js'

// Bowls that shots and light knocks beat into the coachwork. The mesh stays as
// it is, only the light bends: reflections show a dent long before its depth
// does. See src/game/car-dents.js.
export const dentsGLSL=`
uniform int dentCount;
uniform vec4 dentAt[${SHOWN}];  // place in the world, radius in metres
uniform vec4 dentWay[${SHOWN}]; // the way the metal was pushed, depth in metres
// Tilts the normal towards the middle of every dent around this pixel. Returns
// how far the metal is bent, on the scale of crumpled(), for folds and cracks.
float dented(inout Surface s){
  float bent=0.;
  vec3 tilt=vec3(0.);
  for(int i=0;i<dentCount;i++){
    vec3 d=w-dentAt[i].xyz,way=dentWay[i].xyz;
    float r=dentAt[i].w,deep=dentWay[i].w;
    // The other side of the car did not take the blow.
    if(dot(d,d)>r*r*1.6||dot(N,way)>-.2)continue;
    d-=way*dot(d,way);
    float far=length(d);
    // The sheet holds longer where it is folded, so no dent is round.
    float q=far/(r*(.8+.4*grain3(d*(2.2/r)+float(i)*5.3).x));
    if(q>=1.)continue;
    // A wide shallow bowl with a deeper one in its middle.
    float rim=1.-q*q,core=exp(-10.*q*q);
    tilt-=d/max(far,1e-4)*(2.4*q*rim+7.6*q*core)*deep/r;
    bent=max(bent,deep*(.6*rim*rim+.4*core));
  }
  if(bent>0.)s.normal=normalize(s.normal+tilt-s.normal*dot(tilt,s.normal));
  return bent*2.4;
}
`
