import {MAP} from './block-map.js'

// The light volume: cells of 4 m over the whole map, 32 layers that start a
// metre above the street and grow to 8 m at roof height. It is refreshed in
// blocks of 16 x 16 columns.
export const GRID={cell:4,width:MAP.width/4,depth:MAP.depth/4,layers:32,block:16,
  across:MAP.width/64,down:MAP.depth/64,blocks:MAP.width/64*MAP.depth/64}
// Layer heights follow a*k + b*k*k. The shader uses the same constants.
export const LAYERS={a:1.9,b:.1}
export const layerHeight=k=>LAYERS.a*(k+.5)+LAYERS.b*(k+.5)**2
export const layerAt=y=>(Math.sqrt(LAYERS.a**2+4*LAYERS.b*Math.max(0,y))-LAYERS.a)/(2*LAYERS.b)-.5

// Sweeps over one block until its light has settled.
export const SETTLED=40
// The first sweeps of a new city replace the light completely: every one
// adds a bounce. After damage the old light fades out over a few sweeps.
const FRESH=2,FADE=9,FADE_WEIGHT=.24
const AFTER_FADE=5

export class LightSchedule{
  constructor(){
    this.age=new Int16Array(GRID.blocks)
    this.sweeps=new Uint16Array(GRID.blocks)
    this.jobs=[]
    this.reset()
  }
  reset(){
    this.age.fill(0)
    this.sweeps.fill(0)
    this.pending=true
  }
  // Light changes around the damage and along the shadow it used to cast.
  disturb(rects,sun){
    const size=GRID.block*GRID.cell,flat=Math.hypot(sun.x,sun.z)
    const reach=Math.min(180,flat*110/Math.max(.12,sun.y)),dx=flat?-sun.x/flat*reach:0,dz=flat?-sun.z/flat*reach:0
    for(const r of rects){
      const x0=Math.min(r.x0,r.x0+dx)-52,x1=Math.max(r.x1,r.x1+dx)+52
      const z0=Math.min(r.z0,r.z0+dz)-52,z1=Math.max(r.z1,r.z1+dz)+52
      for(let z=0;z<GRID.down;z++)for(let x=0;x<GRID.across;x++){
        if((x+1)*size<=x0||x*size>=x1||(z+1)*size<=z0||z*size>=z1)continue
        const i=z*GRID.across+x
        if(this.age[i]>=FRESH)this.age[i]=-FADE
      }
    }
    this.pending=true
  }
  // The sun has moved a little: blend every settled block to the new light.
  fade(){
    for(let i=0;i<GRID.blocks;i++)if(this.age[i]>=FRESH)this.age[i]=-FADE
    this.pending=true
  }
  weight(age){return age<0?FADE_WEIGHT:age<FRESH?1:1/(age-FRESH+2)}
  // The most urgent blocks: unlit or outdated before settled, near before far.
  pick(count,eye){
    const {jobs}=this
    jobs.length=0
    if(!this.pending)return jobs
    const ranked=[]
    for(let i=0;i<GRID.blocks;i++){
      const age=this.age[i]
      if(age>=SETTLED)continue
      const x=i%GRID.across,z=Math.floor(i/GRID.across),size=GRID.block*GRID.cell
      const away=Math.hypot((x+.5)*size+MAP.left-eye.x,(z+.5)*size+MAP.top-eye.z)
      // Blocks without any light come first. Outdated ones take turns, so a
      // collapse refreshes evenly.
      const rank=age===0?away-1e4:age<0?(age+FADE)*140+Math.min(away,600)-900:age*140+Math.min(away,600)
      ranked.push({i,x,z,age,rank})
    }
    if(!ranked.length){this.pending=false;return jobs}
    ranked.sort((a,b)=>a.rank-b.rank)
    for(const {i,x,z,age} of ranked.slice(0,count)){
      jobs.push({x,z,weight:this.weight(age),sweep:this.sweeps[i]})
      this.sweeps[i]=(this.sweeps[i]+1)%4096
      this.age[i]=age===-1?AFTER_FADE:age+1
    }
    return jobs
  }
}
