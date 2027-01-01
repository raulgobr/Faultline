import {FRONT,REACH} from '../game/effects-reactor-plan.js'

// What the shock wave of the great explosion does to trees. They bend away from
// it as it passes, and swing back into the thin air behind it. Only the vertex
// stage of wood and leaves asks, see materials/forest.js and foliage.js.
const CALM=9   // seconds after the front in which a tree comes to rest

export const frontWindGLSL=`
uniform vec4 shock;       // place of the explosion in x and z, radius of its front, 1 while it runs
// Share of its height by which the top of a tree leans over, and where to.
vec2 frontWind(vec2 at){
  vec2 away=at-shock.xy;
  float far=length(away),late=(shock.z-far)/${FRONT}.;
  if(late<=0.||late>${CALM}.)return vec2(0.);
  float push=smoothstep(0.,.12,late)*exp(-late*.95)-.3*smoothstep(1.4,2.6,late)*(1.-smoothstep(3.,${CALM}.,late));
  push+=.16*sin(late*8.+dot(at,vec2(.9,.7)))*exp(-late*.5)*smoothstep(0.,.3,late);
  return away*(.46*push*min(1.,380./(far+90.))/max(far,1.));
}
`
const still=new Float32Array(4),now=new Float32Array(4)

// The uniform for this picture. `nuke` is `fx.nuke` of effects-reactor.js.
export function frontWind(nuke){
  if(!nuke?.on||nuke.front>REACH+CALM*FRONT)return still
  now[0]=nuke.site.x;now[1]=nuke.site.z;now[2]=nuke.front;now[3]=1
  return now
}
