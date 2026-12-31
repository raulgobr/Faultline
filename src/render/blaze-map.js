import {BAYS,LEVELS} from '../game/blaze-fire.js'
import {HEIGHT,LOTS,ROW,WIDTH} from '../game/blaze-soot.js'

// Heat and soot of all bays on the graphics card, for facade-fire.js. The
// texture is a single black texel until something burns, and then only the
// part of a building that has changed is sent.
export class BlazeMap{
  constructor(ctx){
    this.gl=ctx.gl
    this.texture=ctx.gl.createTexture()
    this.soot=null
    this.blank()
  }
  // How many buildings have burnt.
  get blazing(){return this.soot?.count??0}
  set(program){
    program.set('blazing',this.blazing).tex('blazeMap',this.texture)
    if(this.blazing)program.set('blazeBox',this.soot.boxes).set('blazeLot',this.soot.lots)
  }
  bind(){
    const {gl}=this
    gl.activeTexture(gl.TEXTURE0)
    gl.bindTexture(gl.TEXTURE_2D,this.texture)
    return gl
  }
  blank(){this.allocate(1,1,new Uint8Array(2))}
  allocate(width,height,data){
    const gl=this.bind()
    gl.pixelStorei(gl.UNPACK_ALIGNMENT,1)
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RG8,width,height,0,gl.RG,gl.UNSIGNED_BYTE,data)
    gl.pixelStorei(gl.UNPACK_ALIGNMENT,4)
    for(const [k,v] of [[gl.TEXTURE_MIN_FILTER,gl.NEAREST],[gl.TEXTURE_MAG_FILTER,gl.NEAREST],
      [gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,k,v)
  }
  update(soot){
    if(soot!==this.soot){
      this.soot=soot
      this.version=-1
      if(!soot){this.blank();return}
      this.allocate(WIDTH,HEIGHT,soot.data)
      soot.dirty.fill(0)
    }
    if(!soot||this.version===soot.version)return
    this.version=soot.version
    this.send(soot)
  }
  send(soot){
    const gl=this.bind()
    gl.pixelStorei(gl.UNPACK_ALIGNMENT,1)
    gl.pixelStorei(gl.UNPACK_ROW_LENGTH,WIDTH)
    for(let lot=0;lot<LOTS;lot++){
      if(!soot.dirty[lot])continue
      soot.dirty[lot]=0
      const x=lot%ROW*BAYS,y=Math.floor(lot/ROW)*LEVELS
      gl.pixelStorei(gl.UNPACK_SKIP_PIXELS,x)
      gl.pixelStorei(gl.UNPACK_SKIP_ROWS,y)
      gl.texSubImage2D(gl.TEXTURE_2D,0,x,y,BAYS,LEVELS,gl.RG,gl.UNSIGNED_BYTE,soot.data)
    }
    for(const k of [gl.UNPACK_ROW_LENGTH,gl.UNPACK_SKIP_PIXELS,gl.UNPACK_SKIP_ROWS])gl.pixelStorei(k,0)
    gl.pixelStorei(gl.UNPACK_ALIGNMENT,4)
  }
}
