import {beastVertex,beastFragment,beastDepthVertex,beastDepthFragment,TEXELS} from './beast-shaders.js'
import {NAMES} from '../game/wildlife-kinds.js'
import {coatTable,restTable,COAT_TEXELS} from '../game/wildlife-coats.js'

// Draws animals as one smooth skin each, bent by its bones on the graphics card:
// one instanced draw for all of a kind at the same level of detail. The meshes
// come from src/assets/models/animals.bin, the bones from wildlife-pose.js, one row
// of a texture per animal and picture. The close ones wear their coat in layers.
const STEP=32,LEVELS=['+','','-far']

export class Beasts{
  constructor(ctx){
    this.ctx=ctx
    this.surface=ctx.program(beastVertex,beastFragment,'beasts')
    this.depth=ctx.program(beastDepthVertex,beastDepthFragment,'beasts depth')
    this.meshes=null
    this.rows=[]
    this.index=0
    this.serial=-1
    this.linked=false
    this.herd=null
  }
  // `shapes` are those of the geometry pass, which has sent them to the card.
  furnish(shapes){
    const {gl}=this.ctx
    for(const levels of this.meshes??[])for(const m of levels)gl.deleteVertexArray(m.array)
    this.meshes=null
    if(!NAMES.every(name=>LEVELS.every(l=>shapes['animal-'+name+l])))return
    this.meshes=NAMES.map(name=>LEVELS.map(l=>this.mesh(shapes['animal-'+name+l])))
    gl.bindVertexArray(null)
    if(this.coats)return
    this.coats=this.table(gl.createTexture(),COAT_TEXELS,NAMES.length,coatTable())
    this.rest=this.table(gl.createTexture(),TEXELS,NAMES.length,restTable())
    this.rows=[0,1].map(()=>({texture:gl.createTexture(),height:0}))
  }
  mesh({buffer,elements,at,first,vertices,range,short}){
    const {gl}=this.ctx,array=gl.createVertexArray(),o=at*16
    gl.bindVertexArray(array)
    gl.bindBuffer(gl.ARRAY_BUFFER,buffer)
    for(let i=0;i<4;i++)gl.enableVertexAttribArray(i)
    gl.vertexAttribPointer(0,3,gl.SHORT,true,16,o)
    gl.vertexAttribPointer(1,2,gl.UNSIGNED_BYTE,false,16,o+6)
    gl.vertexAttribPointer(2,4,gl.INT_2_10_10_10_REV,true,16,o+8)
    gl.vertexAttribIPointer(3,2,gl.UNSIGNED_SHORT,16,o+12)
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,elements)
    return {array,count:vertices,type:short?gl.UNSIGNED_SHORT:gl.UNSIGNED_INT,offset:first*(short?2:4),reach:range}
  }
  table(texture,width,height,data){
    const {gl}=this.ctx
    gl.activeTexture(gl.TEXTURE0)
    gl.bindTexture(gl.TEXTURE_2D,texture)
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA32F,width,height,0,gl.RGBA,gl.FLOAT,data)
    for(const k of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,k,gl.NEAREST)
    for(const k of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,k,gl.CLAMP_TO_EDGE)
    return texture
  }
  // `herd` is what Herd of src/game/wildlife-herd.js packed for this picture.
  upload(herd){
    this.herd=this.meshes&&herd?.count?herd:null
    if(!this.herd)return
    const {gl}=this.ctx,{serial,count,rows}=herd
    if(serial!==this.serial)this.index^=1
    this.linked=serial===this.serial+1
    this.serial=serial
    const t=this.rows[this.index]
    if(t.height<count){
      t.height=Math.ceil(count/STEP)*STEP
      this.table(t.texture,TEXELS,t.height,null)
    }
    gl.activeTexture(gl.TEXTURE0)
    gl.bindTexture(gl.TEXTURE_2D,t.texture)
    gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,TEXELS,count,gl.RGBA,gl.FLOAT,rows)
  }
  draw(program,coarser,layered=false){
    const {gl}=this.ctx,{groups,used}=this.herd
    program.tex('bonesNow',this.rows[this.index].texture).tex('restPose',this.rest)
    gl.disable(gl.CULL_FACE)      // ears are open, and the coat has gaps
    for(let i=0;i<used;i++){
      const {kind,level,from,count,layers}=groups[i]
      if(!count)continue
      const m=this.meshes[kind][Math.min(level+coarser,LEVELS.length-1)],n=layered?layers:1
      program.set('firstRow',from).set('reach',m.reach).set('layers',n)
      gl.bindVertexArray(m.array)
      gl.drawElementsInstanced(gl.TRIANGLES,m.count,m.type,m.offset,count*n)
    }
    gl.enable(gl.CULL_FACE)
  }
  cast(matrix,coarser){
    if(this.herd)this.draw(this.depth.use().set('pass',matrix.elements),Math.min(coarser,1))
  }
  // Into the geometry targets, which are bound.
  render(frame){
    if(!this.herd)return
    this.draw(this.surface.use().set('pass',frame.viewProj.elements).set('linked',this.linked?1:0)
      .tex('bonesThen',this.rows[this.index^1].texture).tex('coats',this.coats),0,true)
  }
}
