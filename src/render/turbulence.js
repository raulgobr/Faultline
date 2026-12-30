import {seeded} from '../game/common.js'

// Tileable flow field shared by soot, pulverized concrete and flames. Two
// channels advect the smoke lookup, the other two hold independent detail.
export function turbulence(){
  const width=256, height=256, rng=seeded(91201)
  const data=new Uint8Array(width*height*4)
  const values=new Float32Array(data.length)
  const grid=new Float32Array(width*height)
  for(let c=0;c<4;c++){
    const base=4<<c
    for(let n=base;n<=128;n*=2){
      const weight=.52*(base/n)**.74
      for(let i=0;i<n*n;i++)grid[i]=rng()-.5
      for(let y=0;y<height;y++){
        const v=n*y/height, j=v|0, k=j*n, l=(j+1)%n*n
        const sy=(v-j)**2*(3-2*(v-j))
        let dst=4*y*width+c
        for(let x=0;x<width;x++,dst+=4){
          const u=n*x/width, i=u|0, m=(i+1)%n
          const sx=(u-i)**2*(3-2*(u-i))
          const a=grid[k+i]+sx*(grid[k+m]-grid[k+i])
          const b=grid[l+i]+sx*(grid[l+m]-grid[l+i])
          values[dst]+=(a+(b-a)*sy)*weight
        }
      }
    }
  }
  for(let i=0;i<data.length;i++)data[i]=Math.min(255,Math.max(0,128+values[i]*311))
  return {data,width,height}
}
