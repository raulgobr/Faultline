import {bodyVertex,bodyFragment,bodyDepthVertex,bodyDepthFragment} from './people-shaders.js'
import {Library,VERTEX,REST_TEXELS} from './people-model.js'
import {TEXELS} from '../game/crowd-bones.js'

// Draws the crowd as smooth bodies: one instanced draw for all people with
// the same model and level of detail. The nearest ones show their close-up,
// which only the camera sees: shadows are cast by the level behind it. The only thing that travels to the
// graphics card for each picture is one row of bones per person.
// Rows are added in steps, so a growing crowd rarely means a new texture.
const STEP=64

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
    const corners=gl.createBuffer(),indices=gl.createBuffer(),{data,split}=library
    gl.bindVertexArray(null)
    gl.bindBuffer(gl.ARRAY_BUFFER,corners)
    gl.bufferData(gl.ARRAY_BUFFER,split?data.subarray(0,split):data,gl.STATIC_DRAW)
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,indices)
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,split?data.subarray(split):data,gl.STATIC_DRAW)
    const mesh=l=>({...l,indices:l.indices-split,array:this.mesh(corners,indices,l.vertices)})
    this.meshes=library.models.map(({lods,close})=>({lods:lods.map(mesh),close:close&&mesh(close)}))
    gl.bindVertexArray(null)
    this.wear=this.paint(people.pictures??[],[128,128,128,255])
    // Slopes and roughness, .5 where nothing is raised or worn.
    this.bumps=this.paint(people.relief??[],[128,128,128,255])
    this.rest=gl.createTexture()
    this.table(this.rest,REST_TEXELS,library.models.length,library.rests())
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
    ;[[4,gl.SHORT,true,0],[4,gl.BYTE,true,8],[2,gl.UNSIGNED_SHORT,true,12],[4,gl.UNSIGNED_BYTE,false,16],[4,gl.UNSIGNED_BYTE,true,20]]
      .forEach(([size,type,whole,offset],i)=>{
        gl.enableVertexAttribArray(i)
        gl.vertexAttribPointer(i,size,type,whole,VERTEX,at+offset)
      })
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,indices)
    return vao
  }
  // All pictures side by side in one texture, one plain colour where there are
  // none. They stay display colours: a tint is applied before the light.
  paint(pictures,plain){
    const {gl,anisotropy}=this.ctx,t=gl.createTexture(),high=pictures[0]?.height??1,wide=pictures.reduce((sum,{width})=>sum+width,0)||1
    gl.activeTexture(gl.TEXTURE0)
    gl.bindTexture(gl.TEXTURE_2D,t)
    gl.texStorage2D(gl.TEXTURE_2D,1+Math.floor(Math.log2(Math.max(wide,high))),gl.RGBA8,wide,high)
    if(!pictures.length)gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(plain))
    gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL,gl.NONE)
    let x=0
    for(const image of pictures){
      const {width,height}=image
      if(image.data)gl.texSubImage2D(gl.TEXTURE_2D,0,x,0,width,height,gl.RGBA,gl.UNSIGNED_BYTE,image.data)
      else gl.texSubImage2D(gl.TEXTURE_2D,0,x,0,gl.RGBA,gl.UNSIGNED_BYTE,image)
      x+=width
    }
    gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL,gl.BROWSER_DEFAULT_WEBGL)
    gl.generateMipmap(gl.TEXTURE_2D)
    for(const [k,v] of [[gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],
      [gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,k,v)
    if(anisotropy)gl.texParameterf(gl.TEXTURE_2D,anisotropy.TEXTURE_MAX_ANISOTROPY_EXT,4)
    return t
  }
  grow(t,rows){
    t.height=Math.ceil(rows/STEP)*STEP
    this.table(t.texture,TEXELS,t.height,null)
  }
  // A table of numbers that the shader reads by column and row.
  table(texture,width,height,data){
    const {gl}=this.ctx
    gl.activeTexture(gl.TEXTURE0)
    gl.bindTexture(gl.TEXTURE_2D,texture)
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA32F,width,height,0,gl.RGBA,gl.FLOAT,data)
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
  // `coarser` levels below what the camera sees, whose close-ups are only for
  // the camera itself. Neighbouring groups that share a mesh are one draw.
  draw(program,coarser,closeUps=false){
    const {bodies,meshes,rows,index}=this,{gl}=this.ctx,{groups,used}=bodies
    const shown=({model,lod,close})=>{
      const {lods,close:near}=meshes[model]
      return close&&closeUps&&near||lods[Math.min(lod+coarser,lods.length-1)]
    }
    program.tex('bonesNow',rows[index].texture).tex('restPose',this.rest)
    // Skirts, collars and sleeves are open: their inside is seen as well.
    gl.disable(gl.CULL_FACE)
    for(let i=0;i<used;){
      const mesh=shown(groups[i]),{from}=groups[i]
      let count=0
      do count+=groups[i++].count
      while(i<used&&shown(groups[i])===mesh)
      if(!count)continue
      program.set('firstRow',from)
      gl.bindVertexArray(mesh.array)
      gl.drawElementsInstanced(gl.TRIANGLES,mesh.triangles*3,gl.UNSIGNED_SHORT,mesh.indices,count)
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
      .tex('bonesThen',this.rows[this.index^1].texture).tex('wear',this.wear).tex('bumps',this.bumps).tex('historyMap',history),0,true)
  }
}
