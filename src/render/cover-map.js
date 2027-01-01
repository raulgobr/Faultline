// Hands the trodden places and the wind of a helicopter over to the plants of the
// open country, see src/game/country-cover-tread.js. While the player is in the
// city, or nothing has moved, not one byte is sent.
export class CoverMap{
  constructor(ctx){
    this.ctx=ctx
    this.texture=ctx.gl.createTexture()
    this.sent=null
    this.calm=new Float32Array(4)
    this.shape(1,new Uint8Array([128,128,0,0]))
  }
  shape(size,data){
    const {gl}=this.ctx
    gl.activeTexture(gl.TEXTURE0)
    gl.bindTexture(gl.TEXTURE_2D,this.texture)
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,size,size,0,gl.RGBA,gl.UNSIGNED_BYTE,data)
    for(const k of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,k,gl.LINEAR)
    for(const k of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,k,gl.REPEAT)
  }
  bind(p,cover){
    const tread=cover?.tread
    if(tread?.data)this.send(tread)
    return p.tex('treadMap',this.texture).set('downwash',cover?.downwash??this.calm)
  }
  // The run is over. The next one sends its whole map again.
  release(){
    this.sent=null
  }
  // Rows that have changed since the last picture, all of them for a new run.
  send(tread){
    if(this.sent!==tread){
      this.sent=tread
      this.shape(tread.size,tread.data)
      tread.from=tread.to=0
      return
    }
    if(tread.to<=tread.from)return
    const {gl}=this.ctx,{size,from,to}=tread
    gl.activeTexture(gl.TEXTURE0)
    gl.bindTexture(gl.TEXTURE_2D,this.texture)
    gl.texSubImage2D(gl.TEXTURE_2D,0,0,from,size,to-from,gl.RGBA,gl.UNSIGNED_BYTE,tread.data,from*size*4)
    tread.from=tread.to=0
  }
}
