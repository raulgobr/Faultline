import {WORLD,WATER,groundAt,landAt} from '../game/world.js'

// Heights of the whole world and where there is water, ten metres to a point, for
// shadows of the hills and for dust that follows the ground. Blurred copies make
// a soft shore, because spray and dust mix there. It is worked out in small pieces while
// the alarm sounds, because nobody needs it before.
const CELL=10,ROWS=2          // metres, rows per picture
const LEVELS=5
export const GROUND={left:WORLD.left,top:WORLD.top,wide:Math.round((WORLD.right-WORLD.left)/CELL)+1,
  deep:Math.round((WORLD.bottom+160-WORLD.top)/CELL)+1,cell:CELL}

export class GroundMap{
  constructor(ctx){
    this.ctx=ctx
    this.row=0
    this.data=null
    this.texture=null
    const {left,top,wide,deep}=GROUND
    this.span=new Float32Array([left-CELL/2,top-CELL/2,1/(wide*CELL),1/(deep*CELL)])
  }
  get done(){return this.row>=GROUND.deep}
  // Some rows more. True once the whole map is on the card.
  grow(rows=ROWS){
    if(this.done)return true
    const gl=this.ctx.gl,{left,top,wide,deep}=GROUND
    this.data??=new Float32Array(wide*deep*2)
    if(!this.texture){
      this.texture=gl.createTexture()
      gl.activeTexture(gl.TEXTURE0)
      gl.bindTexture(gl.TEXTURE_2D,this.texture)
      gl.texStorage2D(gl.TEXTURE_2D,LEVELS,gl.RG16F,wide,deep)
      for(const [k,v] of [[gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],
        [gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,k,v)
    }
    const from=this.row,to=Math.min(deep,from+rows)
    for(let j=from;j<to;j++){
      const z=top+j*CELL
      for(let i=0;i<wide;i++){
        const x=left+i*CELL,o=(j*wide+i)*2,dry=landAt(x,z)
        this.data[o]=dry?groundAt(x,z):WATER
        this.data[o+1]=dry?0:1
      }
    }
    gl.activeTexture(gl.TEXTURE0)
    gl.bindTexture(gl.TEXTURE_2D,this.texture)
    gl.texSubImage2D(gl.TEXTURE_2D,0,0,from,wide,to-from,gl.RG,gl.FLOAT,this.data.subarray(from*wide*2,to*wide*2))
    this.row=to
    if(this.done){
      gl.generateMipmap(gl.TEXTURE_2D)
      this.data=null
    }
    return this.done
  }
  bind(program){return program.tex('groundMap',this.texture??this.ctx.black).set('groundSpan',this.span)}
  release(){
    if(this.texture)this.ctx.gl.deleteTexture(this.texture)
    this.texture=this.data=null
    this.row=0
  }
}
