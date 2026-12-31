import {OLD_STEEL} from '../../game/rail-shapes.js'

// Painted steel that has stood over a street for ninety years: coat upon coat, dull
// where the sun reaches it, and rust that begins in the corners behind rivets and
// stiffeners. A part asks for it with its number (`seed`). The shade baked into the
// corners of its model (`cavity`) says where water stays.
export const oldSteelGLSL=`
const float OLD_STEEL=${OLD_STEEL}.;
void oldSteel(inout Surface s){
  float px=pixelSize();
  vec3 at=mover>.5?local:w;
  vec4 big=grain3(at*vec3(.9,.7,.9)+3.7),mid=grain3(at*vec3(5.3,4.1,5.3)),fine=grain3(at*47.);
  float near=resolved(.03,px),flake=mix(.5,.62*fine.x+.38*grain3(at*vec3(131.,97.,131.)).x,near);
  // Repairs were painted over in whatever green was at hand.
  vec3 paint=base*(.8+.3*big.x+.16*(mid.x-.5));
  paint=mix(paint,vec3(luma(paint))*vec3(1.02,1.06,.98)*1.12,.28*smoothstep(.35,.8,big.x));
  s.albedo=paint;
  s.rough=.5+.2*mid.x;
  s.f0=.045;
  // Rust sits deep in corners and on what looks up, where rain stands.
  float corner=1.-smoothstep(.35,.85,cavity),damp=.5*mid.x+.5*big.x+.34*corner+.1*max(face.y,0.);
  float worn=smoothstep(.69,.86,damp+.26*(flake-.5));
  // Runs of it below every joint.
  float run=grain3(vec3(at.x*11.,at.y*.55,at.z*11.)).x*grain3(vec3(at.x*2.3,at.y*.3+7.,at.z*2.3)).x;
  float stain=smoothstep(.30,.56,run+.12*corner)*(1.-abs(face.y));
  s.albedo=mix(s.albedo,s.albedo*vec3(.72,.52,.38)+vec3(.018,.007,.002),.75*stain);
  // The primer shows as a pale rim around each place where the paint has gone.
  float rim=smoothstep(.60,.68,damp+.26*(flake-.5))*(1.-worn)*near;
  s.albedo=mix(s.albedo,vec3(.20,.105,.06),.55*rim);
  vec3 iron=mix(vec3(.055,.022,.011),vec3(.185,.070,.026),fine.x);
  coat(s,iron,.9,worn*.94);
  // Soot of the street below, thicker underneath.
  s.albedo*=mix(1.,.86,smoothstep(.2,-.9,face.y))*(.9+.16*mid.x);
  relief(s,(mid.yzw*.010+fine.yzw*(.006+.05*worn))*near);
}
`
