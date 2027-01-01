// Noise for the maker of the mountains. All of it is fixed: the same place gives
// the same number in every run.
export const smooth=t=>t<=0?0:t>=1?1:t*t*(3-2*t)
export const ramp=(a,b,x)=>smooth((x-a)/(b-a))
export const mix=(a,b,t)=>a+(b-a)*t
export function hash(i,j,seed){
  let n=Math.imul(i+seed*977,374761393)^Math.imul(j-seed*613,668265263)
  n=Math.imul(n^(n>>>13),1274126177)
  return ((n^(n>>>16))>>>0)/4294967296
}
// Slopes at the corners of a lattice instead of values, so no squares show. About -1 to 1.
export function noise(x,z,seed){
  const i=Math.floor(x),j=Math.floor(z),a=x-i,b=z-j
  const u=a*a*a*(a*(a*6-15)+10),v=b*b*b*(b*(b*6-15)+10)
  const lean=(p,q,dx,dz)=>{const t=hash(p,q,seed)*6.283185307;return Math.cos(t)*dx+Math.sin(t)*dz}
  const n=mix(mix(lean(i,j,a,b),lean(i+1,j,a-1,b),u),mix(lean(i,j+1,a,b-1),lean(i+1,j+1,a-1,b-1),u),v)
  return n*1.5
}
export function fbm(x,z,octaves,seed,gain=.5){
  let sum=0,size=1,all=0
  for(let o=0;o<octaves;o++){
    sum+=noise(x,z,seed+o)*size
    all+=size
    size*=gain
    const t=x*1.62-z*1.18
    z=x*1.18+z*1.62+9.7
    x=t+17.1
  }
  return sum/all
}
// Crests where the noise crosses zero, 0 to 1.
export function ridged(x,z,octaves,seed,gain=.5){
  let sum=0,size=1,all=0,last=1
  for(let o=0;o<octaves;o++){
    const n=(1-Math.abs(noise(x,z,seed+o)))**2
    sum+=n*size*last
    all+=size
    last=n
    size*=gain
    const t=x*1.62-z*1.18
    z=x*1.18+z*1.62-5.3
    x=t+11.9
  }
  return sum/all
}
// Numbers in a row, for whatever is thrown at random.
export function dice(seed){
  let a=seed>>>0
  return ()=>{
    a=a+0x6D2B79F5|0
    let t=Math.imul(a^a>>>15,1|a)
    t=t+Math.imul(t^t>>>7,61|t)^t
    return ((t^t>>>14)>>>0)/4294967296
  }
}
