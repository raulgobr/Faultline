import {screenVertex} from './gl.js'

// A cube of tileable noise that every cloud, flame and spark swirl reads.
//   r  round billows, large     g  round billows, small
//   b  wisps                    a  smooth flow, for bending the others
// It is painted once on the graphics card, one slice at a time.
const SIZE=96
const fragment=`
in vec2 uv;out vec4 color;uniform float slice;
vec3 hash(vec3 p,float n){
  uvec3 q=uvec3(ivec3(mod(p,n)))*uvec3(1597334673u,3812015801u,2798796415u);
  uint h=(q.x^q.y^q.z)*1597334673u;
  return vec3(uvec3(h,h*2798796415u,h*3812015801u)>>8u)/16777216.;
}
float gradient(vec3 p,float n){
  p*=n;
  vec3 i=floor(p),f=p-i,u=f*f*f*(f*(f*6.-15.)+10.);
  float sum=0.;
  for(int c=0;c<8;c++){
    vec3 o=vec3(c&1,c>>1&1,c>>2&1),w=mix(1.-u,u,o);
    sum+=w.x*w.y*w.z*dot(hash(i+o,n)*2.-1.,f-o);
  }
  return sum;
}
// 1 in the middle of a cell, 0 in the creases between cells.
float billow(vec3 p,float n){
  p*=n;
  vec3 i=floor(p),f=p-i;
  float near=1.;
  for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++)for(int z=-1;z<=1;z++){
    vec3 o=vec3(x,y,z),d=o+hash(i+o+n,n)-f;
    near=min(near,dot(d,d));
  }
  return 1.-sqrt(near);
}
void main(){
  vec3 p=vec3(uv,slice);
  float large=billow(p,4.)*.62+billow(p,8.)*.27+billow(p,16.)*.11;
  float small=billow(p+.37,9.)*.6+billow(p+.11,18.)*.4;
  float wisp=gradient(p,6.)*.5+gradient(p,12.)*.3+gradient(p,24.)*.2;
  color=vec4((large-.18)*1.55,(small-.18)*1.5,.5+wisp*1.05,.5+gradient(p+.23,4.)*.95);
}`

export class NoiseVolume{
  constructor(ctx){
    this.ctx=ctx
    this.program=ctx.program(screenVertex,fragment,'noise volume')
  }
  // Painted on first use, so start-up can compile shaders side by side.
  get texture(){
    if(this.ready)return this.ready
    const {gl}=this.ctx,t=gl.createTexture(),fbo=gl.createFramebuffer(),kind=gl.TEXTURE_3D
    const before=gl.getParameter(gl.FRAMEBUFFER_BINDING),view=gl.getParameter(gl.VIEWPORT)
    gl.activeTexture(gl.TEXTURE0)
    gl.bindTexture(kind,t)
    gl.texStorage3D(kind,1+Math.floor(Math.log2(SIZE)),gl.RGBA8,SIZE,SIZE,SIZE)
    gl.texParameteri(kind,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR)
    gl.texParameteri(kind,gl.TEXTURE_MAG_FILTER,gl.LINEAR)
    for(const side of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T,gl.TEXTURE_WRAP_R])gl.texParameteri(kind,side,gl.REPEAT)
    gl.bindFramebuffer(gl.FRAMEBUFFER,fbo)
    gl.viewport(0,0,SIZE,SIZE)
    this.program.use()
    for(let i=0;i<SIZE;i++){
      gl.framebufferTextureLayer(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,t,0,i)
      this.program.set('slice',(i+.5)/SIZE)
      this.ctx.quad()
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER,before)
    gl.viewport(...view)
    gl.deleteFramebuffer(fbo)
    gl.activeTexture(gl.TEXTURE0)
    gl.bindTexture(kind,t)
    gl.generateMipmap(kind)
    return this.ready=t
  }
}
