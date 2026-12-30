import {frameBlock,KIND} from './glsl.js'

// Shared by occlusion.js and reflections.js: linear depth at half size with
// smaller copies for long steps, a noise tile and camera-space positions.

// Sky and the hand-held device are stored this far away in metres. Nothing
// can then be darkened by them, hit them with a ray or blend with them.
export const NOTHING=9000
const LEVELS=5

// Needs frameBlock. Camera space is x right, y up, looking down -z.
// Distances are metres along the view axis.
export const cameraGLSL=`
const float NOTHING=${NOTHING.toFixed(1)};
float axisDistance(float depth){return proj[3][2]/(proj[2][2]+depth*2.-1.);}
vec3 cameraPoint(vec2 at,float z){return vec3((at*2.-1.+proj[2].xy)/vec2(proj[0][0],proj[1][1])*z,-z);}
vec3 toWorld(vec3 p){return eye+p*mat3(view);}
// Half-size pixels stand for the lower left pixel of their two by two block.
ivec2 fullPixel(ivec2 px){return min(px*2,ivec2(screen.xy)-1);}
vec2 fullUV(ivec2 px){return (vec2(fullPixel(px))+.5)*screen.zw;}
`
// The noise pattern of a pixel, moved on every frame. Four independent values.
export const diceGLSL=`
uniform sampler2D noiseTile;
vec4 dice(ivec2 px){
  return fract(texelFetch(noiseTile,px&63,0)+frameIndex*vec4(.61803399,.41421356,.73205081,.64575131));
}
`
// Normal of the drawn triangle, without the relief that materials add to
// gNormal. Uses the smoother neighbour on each axis, and the material normal
// where the pixel is an edge or too far away for depth to be exact.
export const facingGLSL=`
vec3 facingAt(ivec2 px,vec3 p,vec3 shaded){
  if(-p.z>260.)return shaded;
  vec3 near[2];
  for(int axis=0;axis<2;axis++){
    ivec2 o=axis==0?ivec2(1,0):ivec2(0,1),edge=ivec2(screen.xy)-1;
    ivec2 a=max(px-o,ivec2(0)),b=min(px+o,edge);
    float za=axisDistance(texelFetch(gDepthMap,a,0).r),zb=axisDistance(texelFetch(gDepthMap,b,0).r);
    near[axis]=abs(za+p.z)<abs(zb+p.z)&&px!=a||px==b?
      p-cameraPoint((vec2(a)+.5)*screen.zw,za):cameraPoint((vec2(b)+.5)*screen.zw,zb)-p;
  }
  vec3 flat_=normalize(cross(near[0],near[1]));
  return dot(flat_,shaded)>.6?flat_:shaded;
}
`

const halve=frameBlock+cameraGLSL+`
uniform sampler2D gDepthMap,gNormalMap;
out float distance_;
void main(){
  ivec2 px=fullPixel(ivec2(gl_FragCoord.xy));
  float depth=texelFetch(gDepthMap,px,0).r;
  bool nothing=depth>=1.||int(texelFetch(gNormalMap,px,0).w)==${KIND.DEVICE};
  distance_=nothing?NOTHING:axisDistance(depth);
}
`
// Averages the pixels that belong to the furthest surface in the block. Thin
// things in front fade out of the small copies instead of growing fat.
const reduce=`
uniform sampler2D above;
uniform vec2 texel;
out float distance_;
void main(){
  vec2 corner=floor(gl_FragCoord.xy)*2.;
  vec4 z=vec4(textureLod(above,(corner+vec2(.5,.5))*texel,0.).r,textureLod(above,(corner+vec2(1.5,.5))*texel,0.).r,
    textureLod(above,(corner+vec2(.5,1.5))*texel,0.).r,textureLod(above,(corner+vec2(1.5,1.5))*texel,0.).r);
  float far=max(max(z.x,z.y),max(z.z,z.w));
  vec4 weight=clamp(1.5-(far-z)/6.,0.,1.);
  distance_=dot(z,weight)/dot(weight,vec4(1.));
}
`

// Position along a Hilbert curve through a square of 64 x 64 pixels.
export function hilbert(x,y,side=64){
  let d=0
  for(let s=side>>1;s>0;s>>=1){
    const rx=x&s?1:0,ry=y&s?1:0
    d+=s*s*((3*rx)^ry)
    if(ry)continue
    if(rx){x=side-1-x;y=side-1-y}
    [x,y]=[y,x]
  }
  return d
}
// A low-discrepancy sequence laid along the curve gives every small group of
// pixels an even spread of values. The filters then average the noise away.
export function noiseTile(side=64){
  const root=1.1673039782614187,steps=[1,2,3,4].map(k=>1/root**k)
  const data=new Uint8Array(side*side*4)
  for(let y=0;y<side;y++)for(let x=0;x<side;x++){
    const n=hilbert(x,y,side)
    steps.forEach((a,k)=>{data[(y*side+x)*4+k]=Math.floor((.5+n*a)%1*256)})
  }
  return data
}

export class ScreenSpace{
  // Both modules share one instance per context.
  static of(ctx){return ctx.screenSpace??=new ScreenSpace(ctx)}
  constructor(ctx){
    const gl=ctx.gl
    this.ctx=ctx
    this.first=ctx.screen(halve,'half depth')
    this.next=ctx.screen(reduce,'depth copy')
    this.sides=[0,1].map(()=>({target:ctx.target({colors:['r32f'],filter:'nearest',mips:true,label:'half depth'}),smaller:[]}))
    this.current=0
    this.noise=gl.createTexture()
    gl.activeTexture(gl.TEXTURE0)
    gl.bindTexture(gl.TEXTURE_2D,this.noise)
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,64,64,0,gl.RGBA,gl.UNSIGNED_BYTE,noiseTile())
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST)
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST)
  }
  get depth(){return this.sides[this.current].target.texture}
  // Last frame's depth, to recognise what was hidden then.
  get lastDepth(){return this.sides[this.current^1].target.texture}
  resize(width,height){
    const w=Math.ceil(width/2),h=Math.ceil(height/2),gl=this.ctx.gl
    if(this.width===w&&this.height===h)return false
    this.width=w;this.height=h
    this.levels=Math.min(LEVELS,1+Math.floor(Math.log2(Math.max(w,h))))
    for(const side of this.sides){
      side.target.resize(w,h)
      gl.bindTexture(gl.TEXTURE_2D,side.target.texture)
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST_MIPMAP_NEAREST)
      for(let level=1;level<this.levels;level++){
        const fbo=side.smaller[level]??=gl.createFramebuffer()
        gl.bindFramebuffer(gl.FRAMEBUFFER,fbo)
        gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,side.target.texture,level)
      }
    }
    return true
  }
  // Once per frame, whichever module comes first. `consume` allows the next.
  prepare(frame,g){
    if(this.ready)return
    this.ready=true
    this.ctx.mark('half depth')
    this.current^=1
    const {ctx,width,height}=this,gl=ctx.gl,side=this.sides[this.current],texture=side.target.texture
    side.target.bind()
    this.first.use().tex('gDepthMap',g.depth).tex('gNormalMap',g.normal)
    ctx.quad()
    const p=this.next.use().tex('above',texture)
    for(let level=1;level<this.levels;level++){
      // Limit sampling to the level above, or this would be a feedback loop.
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_BASE_LEVEL,level-1)
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAX_LEVEL,level-1)
      gl.bindFramebuffer(gl.FRAMEBUFFER,side.smaller[level])
      gl.viewport(0,0,Math.max(1,width>>level),Math.max(1,height>>level))
      p.set('texel',1/Math.max(1,width>>level-1),1/Math.max(1,height>>level-1))
      ctx.quad()
    }
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_BASE_LEVEL,0)
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAX_LEVEL,this.levels-1)
  }
  consume(){this.ready=false}
}
