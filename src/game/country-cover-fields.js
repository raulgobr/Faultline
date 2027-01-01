import {LOTS,growthAt,layRow} from './country-cover-field.js'
import {CARPET,CARPETS} from './country-cover-kinds.js'

// Crops stand so high that a field without them looks mown from the road. Beyond
// the last ring of the carpet they go on in squares of ten metres, each the far
// tile of the crop drawn four times as wide. Only squares that lie in one plot as a
// whole have one, all others end with the carpet.
const SIZE=10
const LOW={stubble:true}       // nothing of it would be seen
const key=(i,j)=>i*4096+j
// Pastures have been fenced off inside some plots: all four corners must be sown.
const spot={}
const sown=(i,j,kind)=>[[.1,.1],[.9,.1],[.1,.9],[.9,.9]].every(([u,v])=>growthAt((i+u)*SIZE,(j+v)*SIZE,spot,1).kind===kind)

export class Fields{
  constructor(batch){
    this.squares=new Map()     // place in `rows` of every square
    this.plots=LOTS.filter(a=>!LOW[a.crop]).map(lot=>({...lot,kind:CARPET[lot.crop],list:batch.list((CARPETS[CARPET[lot.crop]].shape??lot.crop)+'Far'),rows:null,count:0}))
  }
  // Worked out when somebody comes near for the first time.
  plant(plot,burnt){
    const i0=Math.ceil(plot.left/SIZE),i1=Math.floor(plot.right/SIZE),j0=Math.ceil(plot.top/SIZE),j1=Math.floor(plot.bottom/SIZE)
    plot.rows=new Float32Array((i1-i0)*(j1-j0)*16)
    for(let j=j0;j<j1;j++)for(let i=i0;i<i1;i++){
      // Part of it may be a slope where nothing was sown.
      if(layRow(plot.rows,plot.count*16,i,j,SIZE,burnt)!==plot.kind||!sown(i,j,plot.kind))continue
      this.squares.set(key(i,j),plot.count++)
    }
  }
  scorch(burnt){
    for(const {rows,count} of this.plots)if(rows)for(let o=0;o<count*16;o+=16)rows[o+15]=burnt(rows[o],rows[o+2])
  }
  // Whether the square that a tile of the carpet lies in is drawn as a whole.
  takes(i,j,eye,from){
    if(!this.squares.has(key(i,j)))return false
    const x=Math.max(0,Math.abs((i+.5)*SIZE-eye.x)-SIZE/2),z=Math.max(0,Math.abs((j+.5)*SIZE-eye.z)-SIZE/2)
    return x*x+z*z>=from*from
  }
  write(scene,eye,from,reach,slack,burnt){
    for(const plot of this.plots){
      const dx=Math.max(plot.left-eye.x,0,eye.x-plot.right),dz=Math.max(plot.top-eye.z,0,eye.z-plot.bottom)
      if(dx*dx+dz*dz>reach*reach)continue
      if(!plot.rows)this.plant(plot,burnt)
      const {rows,count,list}=plot
      for(let o=0;o<count*16;o+=16){
        const x=rows[o]-eye.x,z=rows[o+2]-eye.z,u=Math.max(0,Math.abs(x)-SIZE/2),v=Math.max(0,Math.abs(z)-SIZE/2),flat=u*u+v*v
        if(flat<from*from||flat>=reach*reach||!scene.visible(x,rows[o+1]-eye.y+1,z,SIZE*.75+Math.sqrt(flat)*slack))continue
        const at=list.extend(1),to=list.array
        for(let k=0;k<16;k++)to[at+k]=rows[o+k]
      }
    }
  }
}
