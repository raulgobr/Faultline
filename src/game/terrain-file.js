// The file of the mountains: numbers of a grid, each written as the difference
// from what its neighbours in the west and the north let expect. Small numbers
// take few bits, and how many depends on how rough the ground around them is.
const RESET=64
const depth=(n,sum)=>{let k=0;while(n<<k<sum&&k<14)k++;return k}
// 0 for level ground to 9 for a cliff.
const rough=v=>v<1?0:v<3?1:v<6?2:v<12?3:v<20?4:v<32?5:v<52?6:v<84?7:v<140?8:9

function contexts(){return {n:new Int32Array(10).fill(1),sum:new Int32Array(10).fill(4)}}
function learn(c,q,value){
  c.sum[q]+=value
  if(++c.n[q]===RESET){c.n[q]>>=1;c.sum[q]>>=1}
}
// What the cells before it say about cell i: a plane through three of them.
function expect(a,i,wide){
  const x=i%wide
  if(i<wide)return x?a[i-1]:0
  if(!x)return a[i-wide]
  return a[i-1]+a[i-wide]-a[i-wide-1]
}
function activity(a,i,wide){
  const x=i%wide
  if(i<wide||!x)return 9
  return rough(Math.abs(a[i-1]-a[i-wide-1])+Math.abs(a[i-wide]-a[i-wide-1])+(x+1<wide?Math.abs(a[i-wide+1]-a[i-wide]):0))
}
const LONG=20
export function pack(values,wide){
  const bytes=[],c=contexts()
  let held=0,bits=0
  const put=(v,n)=>{for(let b=n-1;b>=0;b--){held=held<<1|v>>>b&1;if(++bits===8){bytes.push(held);held=bits=0}}}
  for(let i=0;i<values.length;i++){
    const d=values[i]-expect(values,i,wide),v=d>=0?d*2:-d*2-1,q=activity(values,i,wide),k=depth(c.n[q],c.sum[q]),high=v>>k
    if(high<LONG){for(let b=0;b<high;b++)put(1,1);put(0,1);put(v&(1<<k)-1,k)}
    else{for(let b=0;b<LONG;b++)put(1,1);put(v,18)}
    learn(c,q,v)
  }
  put(0,7)
  let text=''
  for(const b of bytes)text+=String.fromCharCode(b)
  return btoa(text)
}
export function unpack(text,count,wide){
  const raw=atob(text),bytes=new Uint8Array(raw.length+8),out=new Int32Array(count),c=contexts()
  for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i)
  let at=0                            // in bits
  // The bits from there on at the top of a word, 25 of them at least.
  const ahead=()=>{const b=at>>>3;return (bytes[b]<<24|bytes[b+1]<<16|bytes[b+2]<<8|bytes[b+3])<<(at&7)}
  for(let i=0;i<count;i++){
    const q=activity(out,i,wide),k=depth(c.n[q],c.sum[q]),high=Math.clz32(~ahead())
    let v
    if(high<LONG){
      at+=high+1
      v=high<<k|(k?ahead()>>>32-k:0)
      at+=k
    }else{
      at+=LONG
      v=ahead()>>>14
      at+=18
    }
    out[i]=expect(out,i,wide)+(v&1?-(v+1>>1):v>>1)
    learn(c,q,v)
  }
  return out
}
