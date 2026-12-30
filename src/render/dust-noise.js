import {screenVertex} from './gl.js'
import {LayeredTexture,layeredMain} from './dust-grid.js'

// Repeating 3D detail for dust. Each channel is a field of round lumps with
// sharp creases between them, at half the size of the one before. Stacked,
// they look like cauliflower. The cube spans NOISE_SPAN metres.
export const NOISE_SPAN=32
const SIZE=128

const shader=batch=>`
uvec3 scramble(uvec3 v){
  v=v*1664525u+1013904223u;
  v.x+=v.y*v.z;v.y+=v.z*v.x;v.z+=v.x*v.y;
  v^=v>>16u;
  v.x+=v.y*v.z;v.y+=v.z*v.x;v.z+=v.x*v.y;
  return v;
}
float lumps(vec3 p,int n,uint seed){
  p*=float(n);
  ivec3 i=ivec3(floor(p));
  vec3 f=p-vec3(i);
  float best=4.;
  for(int k=0;k<27;k++){
    ivec3 g=ivec3(k%3-1,(k/3)%3-1,k/9-1);
    uvec3 h=scramble(uvec3((i+g+n)%n)+seed);
    vec3 q=vec3(g)+vec3(h&0xffffu)/65535.-f;
    best=min(best,dot(q,q));
  }
  return 1.-best;
}
float layered(vec3 p,int n,uint seed){
  return clamp((lumps(p,n,seed)*.72+lumps(p,n*2,seed+77u)*.28-.22)/.72,0.,1.);
}
vec4 layer(int z){
  vec3 p=vec3(gl_FragCoord.xy,float(z)+.5)/${SIZE}.;
  return vec4(layered(p,4,3u),layered(p,8,11u),layered(p,16,23u),layered(p,32,41u));
}
`+layeredMain(batch)

export function detailNoise(ctx){
  const gl=ctx.gl
  const cube=new LayeredTexture(gl,gl.RGBA8,SIZE,SIZE,SIZE,{repeat:true,levels:6})
  const program=ctx.program(screenVertex,shader(cube.batch),'dust noise').use()
  cube.fill(ctx,program)
  gl.activeTexture(gl.TEXTURE0)
  gl.bindTexture(gl.TEXTURE_3D,cube.texture)
  gl.generateMipmap(gl.TEXTURE_3D)
  gl.deleteProgram(program.id)
  return cube
}
