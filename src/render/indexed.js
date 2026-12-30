// Turns a plain triangle list, eight floats per corner, into shared corners
// and an index list. The card then shades a corner once for all triangles
// around it. Only equal corners are shared, so nothing moves or blends.
const MINUS_ZERO=0x80000000
export function indexed(data,stride=8){
  const bits=new Uint32Array(data.buffer,data.byteOffset,data.length).map(x=>x===MINUS_ZERO?0:x),count=data.length/stride
  const index=new Uint16Array(count),kept=new Uint32Array(data.length)
  let size=64,used=0
  while(size<count*2)size*=2
  const table=new Int32Array(size).fill(-1)
  const same=(a,b)=>{
    for(let k=0;k<stride;k++)if(kept[a+k]!==bits[b+k])return false
    return true
  }
  for(let i=0;i<count;i++){
    const at=i*stride
    let hash=0
    for(let k=0;k<stride;k++)hash=Math.imul(hash^bits[at+k],0x9e3779b1)^hash>>>15
    let slot=(hash^hash>>>16)&size-1
    while(table[slot]>=0&&!same(table[slot]*stride,at))slot=slot+1&size-1
    if(table[slot]<0){
      kept.set(bits.subarray(at,at+stride),used*stride)
      table[slot]=used++
    }
    index[i]=table[slot]
  }
  return {index,corners:new Float32Array(kept.buffer,0,used*stride)}
}
