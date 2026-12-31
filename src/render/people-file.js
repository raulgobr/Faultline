// people.bin as tools/people/export.py wrote it: every number as the
// difference to the corner before, column by column, low bytes and high bytes
// apart, and all of it deflated. Files without `packing` are taken as they are.
export const CORNER=24
const WIDE=[0,2,4,6,12,14],NARROW=[8,9,10,11,16,17,18,19,20,21,22,23]

async function inflate(bytes){
  const stream=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'))
  return new Uint8Array(await new Response(stream).arrayBuffer())
}
// Differences of either sign lie zigzag over the whole numbers.
function wide(out,at,step,count,low,high){
  let v=0
  for(let i=0;i<count;i++,at+=step){
    const z=low[i]|high[i]<<8
    v=v+(z>>>1^-(z&1))&65535
    out[at]=v&255
    out[at+1]=v>>>8
  }
}
export async function unpackPeople(json,bytes){
  if(json.packing!=='columns')return bytes
  const packed=await inflate(bytes),out=new Uint8Array(json.bytes)
  let from=0
  const take=n=>packed.subarray(from,from+=n)
  for(const {close,lods} of json.models)for(const {vertices:[at,n],indices:[first,m]} of [close,...lods]){
    for(const k of WIDE)wide(out,at+k,CORNER,n,take(n),take(n))
    for(const k of NARROW){
      const list=take(n)
      let v=0
      for(let i=0,o=at+k;i<n;i++,o+=CORNER)out[o]=v=v+list[i]&255
    }
    wide(out,first,2,m,take(m),take(m))
  }
  if(from!==packed.length)throw Error('People file: wrong length')
  return out.buffer
}
