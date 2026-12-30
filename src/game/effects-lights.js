// Point lights of all effects. `fx.lights` holds up to 32 of them, eight
// floats each: x, y, z, radius of influence, r, g, b, flags. The colour is
// the radiance on a white wall one metre away. A radius of zero ends the
// list. Light 0 is the strongest and matches flashes[0], whose shadow atlas
// it owns. `fx.flashes` keeps the four signed powers of the game rules.
const MAX=32,FLOATS=8
export const OWNS_SHADOW=1
// Linear colours by temperature, a little less saturated than a pure
// radiator because soot and hot gas are never at one temperature.
const FLAME=[1,.42,.115],HOTTER=[1,.62,.3],VIOLET=[.42,.26,1],BLUE=[.35,.8,1],SPARK=[1,.55,.2],RED=[1,.16,.03]
export const hue={FLAME,HOTTER,VIOLET,BLUE,SPARK,RED}

export class LightList{
  constructor(){
    this.lights=new Float32Array(MAX*FLOATS)
    this.flashes=new Float32Array(16)
    this.pool=Array.from({length:96},()=>({x:0,y:0,z:0,reach:0,r:0,g:0,b:0,power:0,weight:0}))
    this.order=[]
  }
  begin(eye){
    this.eye=eye
    this.count=0
    this.order.length=0
  }
  // `power` is the old signed scale of the game rules (violet when below
  // zero). `strength` is the radiance one metre away.
  add(p,strength,color,power=0){
    if(this.count>=this.pool.length||!(strength>.02))return
    const dx=p.x-this.eye.x,dy=p.y-this.eye.y,dz=p.z-this.eye.z
    const weight=strength/(dx*dx+dy*dy+dz*dz+48)
    if(weight<2e-4)return
    const l=this.pool[this.count++]
    l.x=p.x;l.y=p.y;l.z=p.z
    // Past this distance a light adds less than two percent of daylight.
    l.reach=Math.min(150,Math.sqrt(strength/.035))
    l.r=strength*color[0];l.g=strength*color[1];l.b=strength*color[2]
    l.power=power
    l.weight=power?weight*4:weight
    this.order.push(l)
  }
  finish(){
    const {lights,flashes,order}=this
    order.sort((a,b)=>b.weight-a.weight)
    flashes.fill(0)
    let n=0
    for(const l of order){
      if(!l.power)continue
      flashes[n]=l.x;flashes[n+1]=l.y;flashes[n+2]=l.z;flashes[n+3]=l.power
      if((n+=4)===16)break
    }
    const count=Math.min(MAX,order.length)
    for(let i=0;i<count;i++){
      const l=order[i],o=i*FLOATS
      lights[o]=l.x;lights[o+1]=l.y;lights[o+2]=l.z;lights[o+3]=l.reach
      lights[o+4]=l.r;lights[o+5]=l.g;lights[o+6]=l.b
      lights[o+7]=i===0&&Math.abs(l.power)>5?OWNS_SHADOW:0
    }
    if(count<MAX)lights[count*FLOATS+3]=0
    return count
  }
}
