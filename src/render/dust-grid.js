// Layout of the dust simulation. WebGL2 fills a whole 2D target in one draw
// but only single layers of a 3D one, so the horizontal layers of the grid
// lie side by side as tiles of a flat texture. Pressure packs four stacked
// cells into one texel, which makes its many iterations four times cheaper.
export const GRIDS=[null,
  {nx:128,ny:48,nz:128,cell:2.5,columns:8,iterations:14},
  {nx:176,ny:64,nz:176,cell:1.8,columns:8,iterations:18}]

export function gridShape(quality){
  const g=GRIDS[quality]
  if(!g)return null
  const rows=g.ny/g.columns,blocks=g.ny/4,blockColumns=4
  return {...g,rows,blocks,blockColumns,width:g.nx*g.columns,height:g.nz*rows,
    packedWidth:g.nx*blockColumns,packedHeight:g.nz*blocks/blockColumns,
    span:[g.nx*g.cell,g.ny*g.cell,g.nz*g.cell]}
}
// Texel of a cell in the flat texture. The shader functions below match.
export const texelOf=(s,x,y,z)=>[x+s.nx*(y%s.columns),z+s.nz*Math.floor(y/s.columns)]
export const cellOf=(s,px,py)=>[px%s.nx,Math.floor(px/s.nx)+s.columns*Math.floor(py/s.nz),py%s.nz]

export const gridGLSL=s=>`
const ivec3 N=ivec3(${s.nx},${s.ny},${s.nz}); // cells to the east, up and south
const float CELL=${s.cell.toFixed(3)};
const int COLS=${s.columns},BLOCKS=${s.blocks},BLOCK_COLS=${s.blockColumns};
const vec2 SHEET=vec2(${s.width}.,${s.height}.);
ivec2 at(ivec3 c){return c.xz+ivec2(N.x*(c.y%COLS),N.z*(c.y/COLS));}
ivec3 cellAt(ivec2 px){ivec2 t=px/N.xz;return ivec3(px.x-t.x*N.x,t.x+t.y*COLS,px.y-t.y*N.z);}
ivec2 blockTexel(ivec3 b){return b.xz+ivec2(N.x*(b.y%BLOCK_COLS),N.z*(b.y/BLOCK_COLS));}
ivec3 blockAt(ivec2 px){ivec2 t=px/N.xz;return ivec3(px.x-t.x*N.x,t.x+t.y*BLOCK_COLS,px.y-t.y*N.z);}
bool within(vec3 c){return all(greaterThan(c,vec3(0.)))&&all(lessThan(c,vec3(N)));}
// Smooth lookup at a position in cells. Cell centres are at .5.
vec4 grid(sampler2D field,vec3 c){
  c=clamp(c,vec3(.5),vec3(N)-.5);
  float y=c.y-.5,low=floor(y),high=min(low+1.,float(N.y-1)),cols=float(COLS);
  vec2 a=vec2(mod(low,cols),floor(low/cols)),b=vec2(mod(high,cols),floor(high/cols)),tile=vec2(N.xz);
  return mix(textureLod(field,(c.xz+a*tile)/SHEET,0.),textureLod(field,(c.xz+b*tile)/SHEET,0.),y-low);
}
`

export function flatTexture(gl,internal,width,height,filter=gl.NEAREST){
  const texture=gl.createTexture()
  gl.activeTexture(gl.TEXTURE0)
  gl.bindTexture(gl.TEXTURE_2D,texture)
  gl.texStorage2D(gl.TEXTURE_2D,1,internal,width,height)
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,filter)
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,filter)
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE)
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE)
  return texture
}
export function framebuffer(gl,...textures){
  const fbo=gl.createFramebuffer()
  gl.bindFramebuffer(gl.FRAMEBUFFER,fbo)
  textures.forEach((t,i)=>gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0+i,gl.TEXTURE_2D,t,0))
  gl.drawBuffers(textures.map((_,i)=>gl.COLOR_ATTACHMENT0+i))
  return fbo
}

// A 3D texture that shaders fill eight layers at a time. The third texture
// axis is height, so its layers match the tiles of the flat sheets.
export class LayeredTexture{
  constructor(gl,internal,width,height,depth,{repeat=false,levels=1}={}){
    Object.assign(this,{gl,width,height,depth})
    this.batch=Math.min(8,gl.getParameter(gl.MAX_DRAW_BUFFERS),gl.getParameter(gl.MAX_COLOR_ATTACHMENTS))
    const texture=this.texture=gl.createTexture(),t=gl.TEXTURE_3D
    gl.activeTexture(gl.TEXTURE0)
    gl.bindTexture(t,texture)
    gl.texStorage3D(t,levels,internal,width,height,depth)
    gl.texParameteri(t,gl.TEXTURE_MIN_FILTER,levels>1?gl.LINEAR_MIPMAP_LINEAR:gl.LINEAR)
    gl.texParameteri(t,gl.TEXTURE_MAG_FILTER,gl.LINEAR)
    for(const axis of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T,gl.TEXTURE_WRAP_R])
      gl.texParameteri(t,axis,repeat?gl.REPEAT:gl.CLAMP_TO_EDGE)
    this.targets=[]
    for(let base=0;base<depth;base+=this.batch){
      const fbo=gl.createFramebuffer(),used=[]
      gl.bindFramebuffer(gl.FRAMEBUFFER,fbo)
      for(let i=0;i<this.batch;i++){
        if(base+i<depth)gl.framebufferTextureLayer(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0+i,texture,0,base+i)
        used.push(base+i<depth?gl.COLOR_ATTACHMENT0+i:gl.NONE)
      }
      gl.drawBuffers(used)
      this.targets.push({fbo,base})
    }
  }
  // The program has the outputs of layeredMain() and a uniform `base`.
  fill(ctx,program){
    const gl=this.gl
    gl.viewport(0,0,this.width,this.height)
    for(const {fbo,base} of this.targets){
      gl.bindFramebuffer(gl.FRAMEBUFFER,fbo)
      program.set('base',base)
      ctx.quad()
    }
  }
  release(){
    for(const {fbo} of this.targets)this.gl.deleteFramebuffer(fbo)
    this.gl.deleteTexture(this.texture)
  }
}
// Calls `vec4 layer(int index)` for every attached layer.
export const layeredMain=batch=>`
uniform int base;
layout(location=0) out vec4 layers[${batch}];
void main(){${Array.from({length:batch},(_,i)=>`layers[${i}]=layer(base+${i});`).join('')}}
`
