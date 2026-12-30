// Up to 32 point lights in one uniform block. Effects may hand over ready
// lights (8 floats each: x, y, z, radius, r, g, b, flags); the four signed
// flashes of the game rules are converted otherwise.
const MAX=32
export class Lights{
  constructor(ctx){
    this.ctx=ctx
    this.buffer=new ArrayBuffer(MAX*32+16)
    this.place=new Float32Array(this.buffer,0,MAX*4)
    this.power=new Float32Array(this.buffer,MAX*16,MAX*4)
    this.info=new Int32Array(this.buffer,MAX*32,4)
    this.bytes=new Uint8Array(this.buffer)
  }
  add(x,y,z,radius,r,g,b){
    if(this.count>=MAX||!(radius>0))return
    const o=this.count++*4
    this.place[o]=x;this.place[o+1]=y;this.place[o+2]=z;this.place[o+3]=radius
    this.power[o]=r;this.power[o+1]=g;this.power[o+2]=b;this.power[o+3]=0
  }
  // Light 0 owns the depth views around the strongest flash. Lists sorted
  // by brightness on screen may start with another light.
  lead(flash){
    const {place,power}=this
    for(let o=0;o<this.count*4;o+=4){
      if(place[o]!==Math.fround(flash[0])||place[o+1]!==Math.fround(flash[1])||place[o+2]!==Math.fround(flash[2]))continue
      for(let k=0;k<4;k++){
        const p=place[k],q=power[k]
        place[k]=place[o+k];power[k]=power[o+k]
        place[o+k]=p;power[o+k]=q
      }
      return true
    }
    return false
  }
  // `shadowed` tells that `fx.flashes[0]` has fresh depth views.
  gather(fx,arena,shadowed){
    this.count=0
    // The effects may keep light objects of their own under the same name.
    const list=ArrayBuffer.isView(fx.lights)?fx.lights:null,flashes=fx.flashes
    if(list)for(let i=0;i+7<list.length&&list[i+3]>0;i+=8)this.add(list[i],list[i+1],list[i+2],list[i+3],list[i+4],list[i+5],list[i+6])
    else if(flashes)for(let i=0;i<flashes.length;i+=4){
      const p=flashes[i+3],s=Math.abs(p)*1.5
      if(p)this.add(flashes[i],flashes[i+1],flashes[i+2],Math.min(132,Math.sqrt(Math.abs(p)/.012)),
        p<0?.36*s:s,p<0?.24*s:.42*s,p<0?s:.1*s)
    }
    for(const u of arena.response?.units??[]){
      if(u.hp<=0||u.kind!=='patrol'&&u.kind!=='engine')continue
      const t=Math.floor(arena.time*15)%10,red=t===0||t===2,blue=t===5||t===7
      if(red||blue)this.add(u.p.x,u.p.y+.53*u.s.y,u.p.z,26,red||u.kind==='engine'?22:1,1,blue&&u.kind!=='engine'?26:1)
    }
    this.info[0]=this.count
    this.info[1]=shadowed&&this.lead(flashes)?1:0
    this.ctx.upload(this.ctx.lightBuffer,this.bytes)
  }
}
