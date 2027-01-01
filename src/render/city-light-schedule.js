import {MAP} from './block-frame.js'

// The light volume: cells of 4 m over the whole map, 32 layers that start a
// metre above the street and grow to 8 m at roof height. It is refreshed in
// blocks of 16 x 16 columns.
export const GRID={cell:4,width:MAP.width/4,depth:MAP.depth/4,layers:32,block:16,
  across:MAP.width/64,down:MAP.depth/64,blocks:MAP.width/64*MAP.depth/64}
// Layer heights follow a*k + b*k*k. The shader uses the same constants.
export const LAYERS={a:1.9,b:.1}
export const layerHeight=k=>LAYERS.a*(k+.5)+LAYERS.b*(k+.5)**2
export const layerAt=y=>(Math.sqrt(LAYERS.a**2+4*LAYERS.b*Math.max(0,y))-LAYERS.a)/(2*LAYERS.b)-.5

// Sweeps over one block until its light has settled: on land, on the water
// beside it, and on open water, where the sky is found at once.
export const SETTLED=40
const BESIDE=16,OPEN=2
// The first sweeps of a new city replace the light completely: every one
// adds a bounce. After damage the old light fades out over a few sweeps.
const FRESH=2,FADE=9,FADE_WEIGHT=.24
const AFTER_FADE=5
const SIDE=GRID.block*GRID.cell
// Metres around the player that settle together. What is farther waits.
const NEAR=600,LATER=8
// While the sky changes: metres from the player at which a block has its turn half as often.
const OFTEN=60
const MOST=16
const wrap=(v,n)=>((v%n)+n)%n

export class LightSchedule{
  constructor(){
    // Block of the land that the window begins with, see block-frame.js.
    this.x=this.z=0
    this.age=new Int16Array(GRID.blocks)
    this.goal=new Uint8Array(GRID.blocks).fill(SETTLED)
    this.sweeps=new Uint16Array(GRID.blocks)
    this.turn=0
    this.turns=new Uint32Array(GRID.blocks)  // when each had its last one
    this.jobs=[]
    // The places of a picture are used over and over.
    this.pool=Array.from({length:MOST},()=>({x:0,z:0,weight:0,sweep:0}))
    this.best=new Int32Array(MOST)
    this.rank=new Float64Array(MOST)
    this.reset()
  }
  reset(){
    this.age.fill(0)
    this.sweeps.fill(0)
    this.pending=true
  }
  // Calls `use` for every block that meets the rectangle, given in texels.
  across(x0,z0,x1,z1,use){
    const left=Math.max(this.x,Math.floor(x0/SIDE)),right=Math.min(this.x+GRID.across,Math.ceil(x1/SIDE))
    const top=Math.max(this.z,Math.floor(z0/SIDE)),bottom=Math.min(this.z+GRID.down,Math.ceil(z1/SIDE))
    for(let z=top;z<bottom;z++)for(let x=left;x<right;x++)use(wrap(z,GRID.down)*GRID.across+wrap(x,GRID.across))
  }
  // The window has moved. Blocks keep their places, see MapFrame.
  follow({x,z}){this.x=x/SIDE;this.z=z/SIDE}
  // New land in these rectangles, `lands` of it more than water: it is dark so far.
  open(rects,lands){
    for(const r of rects)this.across(r.x0,r.z0,r.x1,r.z1,i=>{this.age[i]=this.sweeps[i]=0;this.goal[i]=OPEN})
    this.shores(lands)
  }
  // Whether a block still waits for its first light.
  get dark(){
    if(this.pending)for(let i=0;i<GRID.blocks;i++)if(this.age[i]>=0&&this.age[i]<FRESH)return true
    return false
  }
  // Where the land is. Without it every block counts as land.
  shores(rects,fresh=false){
    const {goal}=this
    if(fresh)goal.fill(OPEN)
    for(const r of rects){
      this.across(r.x0-SIDE,r.z0-SIDE,r.x1+SIDE,r.z1+SIDE,i=>{if(goal[i]<BESIDE)goal[i]=BESIDE})
      this.across(r.x0,r.z0,r.x1,r.z1,i=>{goal[i]=SETTLED})
    }
    this.pending=true
  }
  // Light changes around the damage and along the shadow it used to cast.
  disturb(rects,sun){
    const flat=Math.hypot(sun.x,sun.z)
    const reach=Math.min(180,flat*110/Math.max(.12,sun.y)),dx=flat?-sun.x/flat*reach:0,dz=flat?-sun.z/flat*reach:0
    for(const r of rects)this.across(Math.min(r.x0,r.x0+dx)-52,Math.min(r.z0,r.z0+dz)-52,
      Math.max(r.x1,r.x1+dx)+52,Math.max(r.z1,r.z1+dz)+52,i=>{if(this.age[i]>=FRESH)this.age[i]=-FADE})
    this.pending=true
  }
  // The sun has moved a little: blend every settled block to the new light.
  fade(){
    for(let i=0;i<GRID.blocks;i++)if(this.age[i]>=FRESH)this.age[i]=-FADE
    this.pending=true
  }
  weight(age){return age<0?FADE_WEIGHT:age<FRESH?1:1/(age-FRESH+2)}
  // The most urgent blocks: unlit or outdated before settled, near before far.
  // The list belongs to the schedule and holds until the next call. While the sky is
  // `turning` into another one no block is ever done, and all take turns.
  pick(count,eye,turning=false){
    const {jobs,best,rank}=this
    jobs.length=0
    if(!this.pending)return jobs
    let found=0
    this.turn++
    for(let i=0;i<GRID.blocks;i++){
      const age=this.age[i]
      if(age>=this.goal[i])continue
      const u=i%GRID.across,v=(i-u)/GRID.across,x=this.x+wrap(u-this.x,GRID.across),z=this.z+wrap(v-this.z,GRID.down)
      const dx=(x+.5)*SIDE+MAP.left-eye.x,dz=(z+.5)*SIDE+MAP.top-eye.z
      const away=Math.sqrt(dx*dx+dz*dz),far=Math.min(away,NEAR)+Math.max(0,away-NEAR)*LATER
      // Blocks without any light come first, and new land is in sight only after its second
      // turn, see `dark`. Outdated ones take turns, so a collapse refreshes evenly.
      const own=age===0||turning&&age>0&&age<FRESH?away-1e4:turning?(this.turns[i]-this.turn)/(OFTEN+away):age<0?(age+FADE)*140+far-900:age*140+far
      if(found===count&&own>=rank[found-1])continue
      let at=found<count?found++:found-1
      for(;at>0&&rank[at-1]>own;at--){rank[at]=rank[at-1];best[at]=best[at-1]}
      rank[at]=own
      best[at]=i
    }
    if(!found)this.pending=false
    for(let n=0;n<found;n++){
      const i=best[n],age=this.age[i],job=jobs[n]=this.pool[n]
      job.x=i%GRID.across
      job.z=Math.floor(i/GRID.across)
      job.weight=this.weight(age)
      job.sweep=this.sweeps[i]
      this.sweeps[i]=(this.sweeps[i]+1)%4096
      this.turns[i]=this.turn
      this.age[i]=age===-1?AFTER_FADE:turning&&age<0?age:age+1
    }
    return jobs
  }
}
