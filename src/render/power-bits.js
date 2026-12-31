// Which blocks of the city have power: one bit for each block of 56 metres,
// in the uniform block of the frame. So every shader can ask without another
// texture. The game keeps the same grid in arena.power.cells, one byte each.
export const POWER={side:64,pitch:56,words:128}
const ON=0xffffffff
const slot=v=>Math.floor(v/POWER.pitch)+POWER.side/2

export class PowerBits{
  constructor(words){
    this.words=words
    this.release()
  }
  release(){
    this.words.fill(ON)
    this.source=this.revision=undefined
    this.share=1      // of the blocks that have power
    this.version=0    // counts the changes
    this.changed=null // map area of the last change in metres, for light that has to be traced again
  }
  // Copies the grid when it is a new one. Without power stations all is lit.
  update(power){
    this.changed=null
    if(power===this.source&&power?.revision===this.revision)return false
    this.source=power
    this.revision=power?.revision
    const cells=power?.cells,{words}=this,{side,pitch}=POWER
    let lit=0,x0=side,x1=-1,z0=side,z1=-1
    for(let i=0;i<side*side;i++){
      const on=!cells||cells[i]>0,mask=1<<(i&31),was=(words[i>>5]&mask)!==0
      if(on)lit++
      if(on===was)continue
      words[i>>5]^=mask
      const x=Math.floor(i/side),z=i%side
      x0=Math.min(x0,x);x1=Math.max(x1,x);z0=Math.min(z0,z);z1=Math.max(z1,z)
    }
    this.share=lit/(side*side)
    if(x1<0)return false
    this.version++
    const edge=v=>(v-side/2)*pitch
    this.changed={x0:edge(x0),x1:edge(x1+1),z0:edge(z0),z1:edge(z1+1)}
    return true
  }
  // The same answer as mains() below.
  lit(x,z){
    const i=slot(x),j=slot(z)
    if(i<0||j<0||i>=POWER.side||j>=POWER.side)return true
    const n=i*POWER.side+j
    return (this.words[n>>5]>>>(n&31)&1)===1
  }
}

// Needs frameBlock.
export const powerGLSL=`
// 1 where the block has power, 0 where it is dark.
float mains(vec2 xz){
  ivec2 c=ivec2(floor(xz/${POWER.pitch}.))+${POWER.side/2};
  if(any(lessThan(c,ivec2(0)))||any(greaterThanEqual(c,ivec2(${POWER.side}))))return 1.;
  int i=c.x*${POWER.side}+c.y;
  return float(powerBits[i>>7][(i>>5)&3]>>uint(i&31)&1u);
}
// 1 on a clear night, 0 by day, at dusk and in the storm.
float nightTime(){return hour.x*(1.-hour.y);}
// Lamps, signs and screens are drawn for the exposure of the evening. At night
// the eye is open two and a half times as wide, so they send less.
float lampLevel(){return 1.-.62*nightTime();}
`
