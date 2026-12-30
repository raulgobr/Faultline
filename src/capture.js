import {renderSize} from './game/viewport.js'
import {drained} from './game/card.js'

// Filters that work over time need some frames after a change of size.
const settling=300,fewest=3,most=12   // milliseconds, frames

// Rows arrive bottom first. Also runs inside the worker, so it may use
// nothing from outside.
function paint(canvas,{pixels,width,height}){
  const image=new ImageData(width,height),row=width*4
  for(let y=0;y<height;y++)image.data.set(pixels.subarray(row*(height-1-y),row*(height-y)),row*y)
  canvas.width=width;canvas.height=height
  canvas.getContext('2d').putImageData(image,0,0)
  return canvas
}
const encoder=()=>`onmessage=async({data})=>{
  try{postMessage(await (${paint})(new OffscreenCanvas(1,1),data).convertToBlob({type:'image/png'}))}
  catch(error){postMessage(String(error))}
}`
// Packing a picture takes a tenth of a second or more, on its own thread.
function encodeAside(picture){
  return new Promise((done,fail)=>{
    const url=URL.createObjectURL(new Blob([encoder()],{type:'text/javascript'})),worker=new Worker(url)
    const end=(settle,value)=>{
      worker.terminate()
      URL.revokeObjectURL(url)
      settle(value)
    }
    worker.onmessage=({data})=>data instanceof Blob?end(done,data):end(fail,Error(data))
    worker.onerror=()=>end(fail,Error('No worker'))
    worker.postMessage(picture)
  })
}
const toBlob=canvas=>new Promise((done,fail)=>canvas.toBlob(blob=>blob?done(blob):fail(Error('No image')),'image/png'))
const encode=picture=>encodeAside(picture).catch(()=>toBlob(paint(document.createElement('canvas'),picture)))

// Copies the finished image into a buffer on the card. The game goes on and
// fetches it a few frames later, when nothing has to wait for it.
async function readBack(gl){
  const {drawingBufferWidth:width,drawingBufferHeight:height}=gl,buffer=gl.createBuffer()
  gl.bindFramebuffer(gl.READ_FRAMEBUFFER,null)
  gl.bindBuffer(gl.PIXEL_PACK_BUFFER,buffer)
  gl.bufferData(gl.PIXEL_PACK_BUFFER,width*height*4,gl.STREAM_READ)
  gl.readPixels(0,0,width,height,gl.RGBA,gl.UNSIGNED_BYTE,0)
  gl.bindBuffer(gl.PIXEL_PACK_BUFFER,null)
  await drained(gl)
  if(gl.isContextLost())throw Error('The graphics card was reset')
  const pixels=new Uint8Array(width*height*4)
  gl.bindBuffer(gl.PIXEL_PACK_BUFFER,buffer)
  gl.getBufferSubData(gl.PIXEL_PACK_BUFFER,0,pixels)
  gl.bindBuffer(gl.PIXEL_PACK_BUFFER,null)
  gl.deleteBuffer(buffer)
  return {pixels,width,height}
}

// Saves the finished image as a PNG file in the size of the window. The HUD
// is made of page elements and never part of it. `clean` leaves out the
// weapon as well.
export class Capture{
  constructor({saved,failed}){
    this.events={saved,failed}
    this.wanted=this.clean=this.busy=false
    this.frames=0            // still to draw before the copy
  }
  request(clean){
    if(this.wanted||this.busy)return
    this.wanted=true
    this.clean=clean
    this.frames=0
  }
  cancel(){this.wanted=this.clean=false}
  // Before each frame. A game that runs at a lower resolution is shown in
  // full size for a moment. Returns true while it has to stay like that.
  prepare(graphics){
    if(!this.wanted)return false
    if(!this.frames){
      const {canvas,card}=graphics,area=canvas.width*canvas.height
      const {width,height}=renderSize(innerWidth,innerHeight,devicePixelRatio,{maxDimension:graphics.largest})
      const growth=graphics.software?1:width*height/area
      this.frames=1
      if(growth>1.02){
        this.frames=Math.max(fewest,Math.min(most,Math.round(settling/Math.max(16,(card.ms||16)*growth))))
        graphics.setSize(width,height)
      }
    }
    return true
  }
  // Right after the last draw call of a frame.
  drawn(graphics){
    if(!this.wanted||--this.frames>0)return
    this.cancel()
    this.save(graphics.gl?readBack(graphics.gl).then(encode):toBlob(graphics.canvas))
  }
  async save(result){
    this.busy=true
    try{
      const link=document.createElement('a')
      link.href=URL.createObjectURL(await result)
      link.download='Faultline-'+new Date().toISOString().replaceAll(':','-')+'.png'
      link.click()
      setTimeout(()=>URL.revokeObjectURL(link.href),30000)
      this.events.saved()
    }catch(error){
      console.warn('Screenshot failed',error)
      this.events.failed()
    }
    this.busy=false
  }
}
