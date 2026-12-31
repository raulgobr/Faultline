// The file format of baked models, see tools/models/bake.mjs.
//
//   4 bytes  'FLM1'
//   4 bytes  length of the list
//   list     JSON: {corners, indices, shapes:[{name, at, count, first, length,
//            range, open, size}]}, at in corners, first in indices
//   rest     deflated: the corners, then the indices, both as differences to
//            the one before and split into byte planes, which packs them well
//
// One corner is CORNER bytes: position 3 x int16 over +-range of the unit box,
// finish and occlusion as bytes, normal 10-10-10-2, texture coordinate as two
// half floats.
export const CORNER=16
const MAGIC=0x314d4c46   // 'FLM1' read as little endian
const text=new TextDecoder()

export function modelList(bytes){
  const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength)
  if(bytes.byteLength<8||view.getUint32(0,true)!==MAGIC)return null
  const length=view.getUint32(4,true)
  return {list:JSON.parse(text.decode(bytes.subarray(8,8+length))),body:bytes.subarray(8+length)}
}
// Undoes split(): every plane holds the differences of one byte of each item.
// Four planes at a time make one word of four sums, which must not run into
// each other: the top bit of every byte is added apart. Like the two functions
// below it also runs inside a worker and uses nothing from outside.
export function join(planes,size){
  const count=planes.length/size,out=new Uint32Array(planes.length/4),step=size/4
  for(let k=0;k<step;k++){
    const a=4*k*count,b=a+count,c=b+count,d=c+count
    let last=0
    for(let i=0,to=k;i<count;i++,to+=step){
      const more=planes[a+i]|planes[b+i]<<8|planes[c+i]<<16|planes[d+i]<<24
      out[to]=last=(last&0x7f7f7f7f)+(more&0x7f7f7f7f)^(last^more)&0x80808080
    }
  }
  return new Uint8Array(out.buffer)
}
export function split(bytes,size){
  const count=bytes.length/size,out=new Uint8Array(bytes.length)
  for(let b=0,at=0;b<size;b++){
    let last=0
    for(let i=0,from=b;i<count;i++,from+=size){
      out[at++]=bytes[from]-last&255
      last=bytes[from]
    }
  }
  return out
}
// Neighbouring indices are close to each other. Small steps up and down
// become small numbers, so that three of the four planes are nearly empty.
export function packIndices(index){
  const n=index.length,out=new Uint8Array(n*4)
  for(let i=0,last=0;i<n;i++){
    const d=index[i]-last,z=d<<1^d>>31
    last=index[i]
    for(let b=0;b<4;b++)out[b*n+i]=z>>>b*8
  }
  return out
}
export function openIndices(planes){
  const n=planes.length/4,out=new Uint32Array(n)
  for(let i=0,last=0;i<n;i++){
    const z=planes[i]|planes[n+i]<<8|planes[2*n+i]<<16|planes[3*n+i]<<24
    out[i]=last=last+(z>>>1^-(z&1))
  }
  return out
}
// Shapes count their corners from their own first one, so nearly every file
// does with two bytes for an index: a third less to send to the card. The number
// 65535 is not a corner in WebGL 2, it starts a new shape.
export const narrow=index=>index.every(i=>i<65535)?new Uint16Array(index):index
async function inflate(bytes){
  const stream=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'))
  return new Uint8Array(await new Response(stream).arrayBuffer())
}
async function unpack({body,corners,indices,size},{inflate,join,openIndices,narrow}){
  const raw=await inflate(body)
  if(raw.length!==corners+indices)throw Error('A model file is damaged')
  return {corners:join(raw.subarray(0,corners),size),indices:narrow(openIndices(raw.subarray(corners)))}
}
const helpers={inflate,join,openIndices,narrow}
const job=({list:{corners,indices},body})=>({body:body.slice(),corners,indices,size:CORNER})
// {shapes, corners, indices} of one file, or null when it is none.
export async function openModels(bytes,open=data=>unpack(data,helpers)){
  const file=modelList(bytes)
  return file&&{shapes:file.list.shapes,...await open(job(file))}
}

// All files together are tens of megabytes, a third of a second of work. A few
// threads do it while the page builds the city and the driver its shaders.
export const unpacker=()=>`const helpers={${Object.entries(helpers).map(([name,f])=>name+':'+f)}}
let last=Promise.resolve()
onmessage=({data})=>last=last.then(async()=>{
  try{
    const {corners,indices}=await (${unpack})(data,helpers)
    postMessage({corners,indices},[corners.buffer,indices.buffer])
  }catch(error){postMessage(String(error))}
})`
const LANES=3,PATIENCE=12      // threads, and seconds without an answer
export class Unpackers{
  constructor(count=LANES){
    this.url=URL.createObjectURL(new Blob([unpacker()],{type:'text/javascript'}))
    this.lanes=Array.from({length:count},()=>{
      const lane={worker:new Worker(this.url),waiting:[],bytes:0,dead:false,silent:0},{worker,waiting}=lane
      const give=reason=>{
        lane.dead=true
        for(const {fail} of waiting.splice(0))fail(Error(reason))
      }
      // A thread answers in the order in which it was asked.
      worker.onmessage=({data})=>{
        const file=waiting.shift()
        lane.silent=0
        if(typeof data==='string')file?.fail(Error(data));else file?.done(data)
      }
      // A thread that is not allowed to start may say so before it has work. One
      // that dies without a word must not hold up the loading screen. Seconds in
      // which the page itself stands still do not count.
      worker.onerror=()=>give('No worker')
      lane.watch=setInterval(()=>{if(waiting.length&&++lane.silent>PATIENCE)give('No answer')},1000)
      return lane
    })
  }
  // Without its thread a file is opened right here.
  open(bytes){
    return openModels(bytes,data=>this.ask(data)).catch(()=>openModels(bytes))
  }
  // Every file is handed over at once, so that the threads go on while the page
  // is busy with the city. The next one goes where least waits.
  ask(data){
    const lane=this.lanes.reduce((a,b)=>b.bytes<a.bytes?b:a)
    lane.bytes+=data.body.length
    return new Promise((done,fail)=>{
      if(lane.dead)return fail(Error('No worker'))
      lane.waiting.push({done,fail})
      lane.worker.postMessage(data,[data.body.buffer])
    })
  }
  close(){
    for(const {worker,watch} of this.lanes){clearInterval(watch);worker.terminate()}
    URL.revokeObjectURL(this.url)
  }
}
