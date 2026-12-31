import {bodyVertex,bodyFragment,bodyDepthVertex,bodyDepthFragment} from './people-shaders.js'
import {Library,VERTEX} from './people-model.js'
import {TEXELS} from '../game/crowd-bones.js'

// Draws the crowd as smooth bodies: one instanced draw for all people with
// the same model and level of detail. The only thing that travels to the
// graphics card for each picture is one row of bones per person.
// Rows are added in steps, so a growing crowd rarely means a new texture.
const STEP=64
// How a broad or slim build widens the bones: the trunk from the hips, which
// have to go on fitting the legs, up to the chest, and arms and legs.
const BROAD=[0,.5,1,.3,0,0,0,0,0,0,0,0,0,0,0,0,0]
const LONG=[0,0,0,0,0,1,1,0,1,1,0,1,1,0,1,1,0]
const TIP=[1,2,3,4,4,6,7,7,9,10,10,12,13,13,15,16,16]

export class People{
  constructor(ctx){
    this.ctx=ctx
    this.surface=ctx.program(bodyVertex,bodyFragment,'people')
    this.depth=ctx.program(bodyDepthVertex,bodyDepthFragment,'people depth')
    this.library=null
    this.refused=false
    this.bodies=null
    this.rows=[]
    this.index=0
    this.serial=-1
    this.linked=false
  }
  // `people` holds the two files of src/assets and their pictures. Without it
  // the crowd is drawn from parts.
  furnish(people){
    const library=this.library||this.refused||!people?null:this.open(people)
    if(!library)return
    const {gl}=this.ctx
    // Corners and indices lie in one file. WebGL wants a buffer for each.
    const corners=gl.createBuffer(),indices=gl.createBuffer()
    gl.bindVertexArray(null)
    gl.bindBuffer(gl.ARRAY_BUFFER,corners)
    gl.bufferData(gl.ARRAY_BUFFER,library.data,gl.STATIC_DRAW)
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,indices)
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,library.data,gl.STATIC_DRAW)
    this.meshes=library.models.map(model=>{
      const {joints}=model
      model.joint=new Float32Array(joints.flatMap((p,i)=>[...p,LONG[i]]))
      model.axis=new Float32Array(joints.flatMap((p,i)=>{
        const way=joints[TIP[i]].map((v,k)=>v-p[k]),n=1/(Math.hypot(...way)||1)
        return [...way.map(v=>v*n),BROAD[i]]
      }))
      return model.lods.map(({vertices})=>this.mesh(corners,indices,vertices))
    })
    gl.bindVertexArray(null)
    this.wear=this.paint(people.pictures??[])
    this.rows=[0,1].map(()=>({texture:gl.createTexture(),height:0}))
    for(const t of this.rows)this.grow(t,STEP)
    this.library=library
  }
  // A damaged file must not cost the city its picture: the crowd is then
  // drawn from parts, and this says so once.
  open({json,data}){
    try{return new Library(json,data)}
    catch(error){
      this.refused=true
      console.warn('People are drawn from parts',error)
      return null
    }
  }
  mesh(corners,indices,at){
    const {gl}=this.ctx,vao=gl.createVertexArray()
    gl.bindVertexArray(vao)
    gl.bindBuffer(gl.ARRAY_BUFFER,corners)
    ;[[4,gl.SHORT,true,0],[3,gl.BYTE,true,8],[2,gl.UNSIGNED_SHORT,true,12],[4,gl.UNSIGNED_BYTE,false,16],[4,gl.UNSIGNED_BYTE,true,20]]
      .forEach(([size,type,whole,offset],i)=>{
        gl.enableVertexAttribArray(i)
        gl.vertexAttribPointer(i,size,type,whole,VERTEX,at+offset)
      })
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,indices)
    return vao
  }
  // All pictures side by side in one texture, a middle grey where one is
  // missing. They stay display colours: a tint is applied before the light.
  paint(pictures){
    const {gl,anisotropy}=this.ctx,t=gl.createTexture(),count=Math.max(1,pictures.length),side=pictures[0]?.width??1
    gl.activeTexture(gl.TEXTURE0)
    gl.bindTexture(gl.TEXTURE_2D,t)
    gl.texStorage2D(gl.TEXTURE_2D,1+Math.floor(Math.log2(side*count)),gl.RGBA8,side*count,side)
    if(!pictures.length)gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([128,128,128,255]))
    gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL,gl.NONE)
    pictures.forEach((image,i)=>image.data?gl.texSubImage2D(gl.TEXTURE_2D,0,i*side,0,side,side,gl.RGBA,gl.UNSIGNED_BYTE,image.data):
      gl.texSubImage2D(gl.TEXTURE_2D,0,i*side,0,gl.RGBA,gl.UNSIGNED_BYTE,image))
    gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL,gl.BROWSER_DEFAULT_WEBGL)
    gl.generateMipmap(gl.TEXTURE_2D)
    for(const [k,v] of [[gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],
      [gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,k,v)
    if(anisotropy)gl.texParameterf(gl.TEXTURE_2D,anisotropy.TEXTURE_MAX_ANISOTROPY_EXT,4)
    return t
  }
  grow(t,rows){
    const {gl}=this.ctx
    t.height=Math.ceil(rows/STEP)*STEP
    gl.activeTexture(gl.TEXTURE0)
    gl.bindTexture(gl.TEXTURE_2D,t.texture)
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA32F,TEXELS,t.height,0,gl.RGBA,gl.FLOAT,null)
    for(const k of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,k,gl.NEAREST)
    for(const k of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,k,gl.CLAMP_TO_EDGE)
  }
  // Sends the bones of this picture. Those of the last one stay where they
  // are, for the way every spot has moved in between.
  upload(bodies){
    this.bodies=this.library&&bodies?.library===this.library?bodies:null
    if(!this.bodies)return
    const {gl}=this.ctx,{serial,count,rows}=bodies
    // Drawn twice without a step in between, the last picture is unknown.
    if(serial!==this.serial)this.index^=1
    this.linked=serial===this.serial+1
    this.serial=serial
    if(!count)return
    const t=this.rows[this.index]
    if(t.height<count)this.grow(t,count)
    gl.activeTexture(gl.TEXTURE0)
    gl.bindTexture(gl.TEXTURE_2D,t.texture)
    gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,TEXELS,count,gl.RGBA,gl.FLOAT,rows)
  }
  // `coarser` levels below what the camera sees. Neighbouring groups that
  // then share a mesh are one draw.
  draw(program,coarser){
    const {bodies,library,meshes,rows,index}=this,{gl}=this.ctx,{groups,used}=bodies
    program.tex('bonesNow',rows[index].texture)
    // Skirts, collars and sleeves are open: their inside is seen as well.
    gl.disable(gl.CULL_FACE)
    let known=-1
    for(let i=0;i<used;){
      const {model,lod,from}=groups[i],{lods,joint,axis}=library.models[model],k=Math.min(lod+coarser,lods.length-1)
      let count=0
      do count+=groups[i++].count
      while(i<used&&groups[i].model===model&&Math.min(groups[i].lod+coarser,lods.length-1)===k)
      if(!count)continue
      if(known!==model){
        known=model
        program.set('joint',joint).set('axis',axis)
      }
      program.set('firstRow',from)
      gl.bindVertexArray(meshes[model][k])
      gl.drawElementsInstanced(gl.TRIANGLES,lods[k].triangles*3,gl.UNSIGNED_SHORT,lods[k].indices,count)
    }
    gl.enable(gl.CULL_FACE)
  }
  cast(matrix,coarser){
    if(this.bodies?.count)this.draw(this.depth.use().set('pass',matrix.elements),coarser)
  }
  // Into the geometry targets, which are bound.
  render(frame,history){
    if(!this.bodies?.count)return
    this.draw(this.surface.use().set('pass',frame.viewProj.elements).set('linked',this.linked?1:0)
      .tex('bonesThen',this.rows[this.index^1].texture).tex('wear',this.wear).tex('historyMap',history),0)
  }
}
