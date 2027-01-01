// One grid of heights as square patches: fine ones around the eye and coarse ones
// further out. Only their list is rewritten from picture to picture.
export const PATCH=16                // cells along the side of a patch
const MOST=1024                      // patches in one picture

export function patch(){
  const points=new Float32Array((PATCH+1)**2*2),index=new Uint16Array(PATCH*PATCH*6)
  for(let j=0,n=0;j<=PATCH;j++)for(let i=0;i<=PATCH;i++){points[n++]=i;points[n++]=j}
  // Every square is cut from its north-west corner to the south-east one, as in terrain.js.
  for(let j=0,n=0;j<PATCH;j++)for(let i=0;i<PATCH;i++,n+=6){
    const a=j*(PATCH+1)+i,b=a+PATCH+1
    index.set([a,b+1,a+1,a,b,b+1],n)
  }
  return {points,index}
}

export class Sheet{
  // `hole` is a box that another sheet fills: patches within it are left out.
  constructor(ctx,grid,mesh,hole=null){
    this.ctx=ctx
    this.grid=grid
    this.bounds=bounds(grid)
    this.hole=hole
    this.tiles=new Float32Array(MOST*4)
    this.count=0
    this.reach=0
    this.make(mesh)
  }
  make({points,index}){
    const {gl}=this.ctx,vao=this.vao=gl.createVertexArray()
    this.buffer=gl.createBuffer()
    gl.bindVertexArray(vao)
    gl.bindBuffer(gl.ARRAY_BUFFER,points)
    gl.enableVertexAttribArray(0)
    gl.vertexAttribPointer(0,2,gl.FLOAT,false,8,0)
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,index)
    gl.bindBuffer(gl.ARRAY_BUFFER,this.buffer)
    gl.bufferData(gl.ARRAY_BUFFER,this.tiles,gl.DYNAMIC_DRAW)
    gl.enableVertexAttribArray(1)
    gl.vertexAttribPointer(1,4,gl.FLOAT,false,16,0)
    gl.vertexAttribDivisor(1,1)
    gl.bindVertexArray(null)
  }
  // Coarse tiles nearer than `reach` metres are drawn as four fine ones.
  choose(eye,scene,reach){
    const {bounds:b,hole}=this
    this.reach=reach
    this.count=0
    for(let j=0;j<b.down;j++)for(let i=0;i<b.across;i++){
      const k=(j*b.across+i)*2,x=b.left+i*b.size,z=b.top+j*b.size
      if(hole&&x>hole.left&&z>hole.top&&x+b.size<hole.right&&z+b.size<hole.bottom)continue
      if(!this.seen(scene,eye,x,z,b.size,b.coarse[k],b.coarse[k+1]))continue
      const dx=Math.max(x-eye.x,0,eye.x-x-b.size),dz=Math.max(z-eye.z,0,eye.z-z-b.size)
      if(dx*dx+dz*dz>=reach*reach)this.add(i*2*PATCH,j*2*PATCH,2,0)
      else this.split(scene,eye,i*2,j*2,x,z)
    }
  }
  split(scene,eye,i,j,x,z){
    const {bounds:b}=this,half=b.size*.5
    for(let q=0;q<4;q++){
      const a=q&1,c=q>>1,u=i+a,v=j+c,n=(v*b.across*2+u)*2
      if(this.seen(scene,eye,x+a*half,z+c*half,half,b.fine[n],b.fine[n+1]))this.add(u*PATCH,v*PATCH,1,1)
    }
  }
  seen(scene,eye,x,z,size,low,high){
    if(low>=high)return false
    const h=size*.5,tall=(high-low)*.5
    return scene.visible(x+h-eye.x,low+tall-eye.y,z+h-eye.z,Math.hypot(h,h,tall))
  }
  add(x,z,step,fades){
    if(this.count===MOST)return
    const k=this.count++*4
    this.tiles[k]=x
    this.tiles[k+1]=z
    this.tiles[k+2]=step
    this.tiles[k+3]=fades
  }
  draw(program){
    const {gl}=this.ctx
    program.set('fade',this.reach*.72,this.reach)
    gl.bindVertexArray(this.vao)
    gl.bindBuffer(gl.ARRAY_BUFFER,this.buffer)
    gl.bufferSubData(gl.ARRAY_BUFFER,0,this.tiles,0,this.count*4)
    gl.drawElementsInstanced(gl.TRIANGLES,PATCH*PATCH*6,gl.UNSIGNED_SHORT,0,this.count)
  }
}
// Lowest and highest point of every tile, coarse and fine, two numbers each.
export function bounds({heights,wide,deep,cell,left,top}){
  const side=2*PATCH,across=Math.ceil((wide-1)/side),down=Math.ceil((deep-1)/side),w=across*2
  const fine=new Float32Array(w*down*4),coarse=new Float32Array(across*down*2)
  for(let j=0;j<down*2;j++)for(let i=0;i<w;i++){
    let low=Infinity,high=-Infinity
    const end=Math.min(i*PATCH+PATCH,wide-1)
    for(let v=j*PATCH,last=Math.min(v+PATCH,deep-1);v<=last;v++)for(let k=v*wide+i*PATCH;k<=v*wide+end;k++){
      const h=heights[k]
      if(h<low)low=h
      if(h>high)high=h
    }
    fine[(j*w+i)*2]=low
    fine[(j*w+i)*2+1]=high+(high>low?0:.01)
  }
  for(let j=0;j<down;j++)for(let i=0;i<across;i++){
    const a=(j*2*w+i*2)*2,b=a+w*2,k=(j*across+i)*2
    coarse[k]=Math.min(fine[a],fine[a+2],fine[b],fine[b+2])
    coarse[k+1]=Math.max(fine[a+1],fine[a+3],fine[b+1],fine[b+3])
  }
  return {across,down,left,top,size:side*cell,coarse,fine}
}
