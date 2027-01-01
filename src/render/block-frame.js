// The block map is a window on the land. While the player is in the old city it
// stays where it was, and it follows him in large steps when he leaves for the
// airport, the new town or the mountains. A place keeps its texel: what comes in
// on one side takes the room of what goes out on the other. So a step costs the
// new strip only, and a rectangle may lie in up to four pieces of the store.
//
// Map space is metres from the north-west corner of the first window (MAP), and
// goes on beyond it on all sides.
export const MAP={left:-832,top:-1216,width:1664,depth:2048,levels:8}
const STEP={x:384,z:512}   // whole texels of the coarsest level
const KEEP=448             // metres of map that the player has around him at least

export const meets=(a,b)=>a.x0<b.x1&&a.x1>b.x0&&a.z0<b.z1&&a.z1>b.z0
export function overlap(a,b){
  const x0=Math.max(a.x0,b.x0),z0=Math.max(a.z0,b.z0),x1=Math.min(a.x1,b.x1),z1=Math.min(a.z1,b.z1)
  return x1>x0&&z1>z0?{x0,z0,x1,z1}:null
}
const shift=(at,from,size,step)=>{
  const low=from+KEEP-at,high=at-from-size+KEEP
  return low>0?-Math.ceil(low/step)*step:high>0?Math.ceil(high/step)*step:0
}
// The run from a to b as it lies in a store of n texels: [from, to] once or twice.
function runs(a,b,n){
  const base=Math.floor(a/n)*n
  return b<=base+n?[[a-base,b-base]]:[[a-base,n],[0,b-base-n]]
}

export class MapFrame{
  constructor(){this.home()}
  home(){
    this.set(0,0)
    this.known=this.whole
  }
  set(x,z){
    this.x=x;this.z=z
    // Texel x lies at x-baseX, or at x-seamX from there on. The same for rows.
    this.baseX=Math.floor(x/MAP.width)*MAP.width
    this.seamX=this.baseX+MAP.width
    this.baseZ=Math.floor(z/MAP.depth)*MAP.depth
    this.seamZ=this.baseZ+MAP.depth
  }
  get whole(){return {x0:this.x,z0:this.z,x1:this.x+MAP.width,z1:this.z+MAP.depth}}
  get away(){return this.x!==0||this.z!==0}
  // Moves the window when the player comes near its edge. What it still holds from
  // before is `known`.
  follow(eye){
    const dx=shift(eye.x-MAP.left,this.x,MAP.width,STEP.x),dz=shift(eye.z-MAP.top,this.z,MAP.depth,STEP.z)
    if(!dx&&!dz)return false
    this.set(this.x+dx,this.z+dz)
    this.known=overlap(this.known,this.whole)??{x0:this.x,z0:this.z,x1:this.x,z1:this.z}
    return true
  }
  // The rest of the window, as at most four rectangles.
  get unknown(){
    const {x0,z0,x1,z1}=this.whole,k=this.known
    if(k.x1<=k.x0||k.z1<=k.z0)return [this.whole]
    return [{x0,z0,x1:k.x0,z1},{x0:k.x1,z0,x1,z1},{x0:k.x0,z0,x1:k.x1,z1:k.z0},{x0:k.x0,z0:k.z1,x1:k.x1,z1}]
      .filter(r=>r.x1>r.x0&&r.z1>r.z0)
  }
  // Where a texel of the window lies in the store.
  index(x,z){
    return (z-(z<this.seamZ?this.baseZ:this.seamZ))*MAP.width+x-(x<this.seamX?this.baseX:this.seamX)
  }
  stored(rect){
    const r=overlap(rect,this.whole),{baseX,seamX,baseZ,seamZ}=this,out=[]
    // Most rectangles lie in one piece, and most windows where the store begins.
    if(r&&(r.x1<=seamX||r.x0>=seamX)&&(r.z1<=seamZ||r.z0>=seamZ)){
      const x=r.x0<seamX?baseX:seamX,z=r.z0<seamZ?baseZ:seamZ
      return [{x0:r.x0-x|0,z0:r.z0-z|0,x1:r.x1-x|0,z1:r.z1-z|0}]
    }
    if(r)for(const [z0,z1] of runs(r.z0,r.z1,MAP.depth))for(const [x0,x1] of runs(r.x0,r.x1,MAP.width))out.push({x0,z0,x1,z1})
    return out
  }
}
