import {renderSize} from './game/viewport.js'

const patience=40          // milliseconds to spend on a picture in full size
const stages=8             // the temporal filter gains little after that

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
  const fence=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0)
  gl.flush()
  const until=performance.now()+3000
  while(!gl.isContextLost()&&gl.getSyncParameter(fence,gl.SYNC_STATUS)!==gl.SIGNALED){
    if(performance.now()>until)throw Error('The graphics card did not answer')
    await new Promise(done=>setTimeout(done,8))
  }
  if(gl.isContextLost())throw Error('The graphics card was reset')
  const pixels=new Uint8Array(width*height*4)
  gl.bindBuffer(gl.PIXEL_PACK_BUFFER,buffer)
  gl.getBufferSubData(gl.PIXEL_PACK_BUFFER,0,pixels)
  gl.bindBuffer(gl.PIXEL_PACK_BUFFER,null)
  gl.deleteSync(fence)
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
  }
  request(clean){
    if(this.wanted||this.busy)return
    this.wanted=true
    this.clean=clean
  }
  cancel(){this.wanted=this.clean=false}
  // Draws this frame with `picture` and keeps a copy. A game running at a
  // lower resolution is drawn in full size for this one frame.
  take(graphics,picture){
    this.cancel()
    const {gl,canvas}=graphics
    if(!gl){
      const drew=picture()
      if(drew)this.save(toBlob(canvas))
      return drew
    }
    const {width,height}=renderSize(innerWidth,innerHeight,devicePixelRatio,{maxDimension:graphics.largest})
    const area=canvas.width*canvas.height,growth=width*height/area
    let count=1
    if(growth>1.02){
      count=Math.max(1,Math.min(stages,Math.floor(patience/Math.max(2,(graphics.card.ms||8)*growth))))
      graphics.setSize(width,height)
    }
    for(let i=0;i<count;i++)if(!picture())return false
    this.save(readBack(gl).then(encode))
    return true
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
