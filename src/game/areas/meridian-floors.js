import {H,MAT as M,vec} from '../common.js'

// The storeys of the towers that are open round the player: from inside he looks out
// of their windows, from the street he sees what stands behind them. Everywhere else
// the glass shows painted rooms, see render/materials/facade-open.js. The storeys of
// ordinary buildings do the same through arena.indoors. The furniture of a storey is
// drawn only while it is open or has lost a part of its front, and one bumps into it
// only while it is open.
const MOST=5,REACH=20            // storeys at once, metres from the glass
const LOOK=.2,CLEAR=2.2          // seconds between two looks, share per second
const at=vec()

export class OpenFloors{
  constructor(towers,physics){
    this.physics=physics
    this.list=[]
    this.open=[]                 // {lot,level,clear}, read by the renderer
    this.wait=0
    for(const s of towers)this.add(s)
  }
  // Every sheet of glass knows the number of its building and of its storey.
  add(s){
    const floors=new Map()
    for(const m of s.members)for(const a of m.parts){
      if(a.mat<M.FACADE||a.mat>=M.ROOF||!a.suite)continue
      const lot=Math.floor((a.suite-1)/36),p=at.copy(a.p).applyQuaternion(s.q).add(s.p),rows=Math.max(1,Math.round(a.s.y/H))
      for(let i=0;i<rows;i++){
        const level=a.param+i,key=lot*64+level,f=floors.get(key)??{lot,level,core:m.on[0],y:p.y+(i+.5-rows/2)*H,x:0,z:0,n:0,r:0,sheets:[],clear:0,wanted:false}
        f.x+=p.x;f.z+=p.z;f.n++
        f.sheets.push(p.x,p.z,a.s.x/2)
        floors.set(key,f)
      }
    }
    for(const f of floors.values()){
      f.x/=f.n;f.z/=f.n
      for(let i=0;i<f.sheets.length;i+=3)f.r=Math.max(f.r,Math.hypot(f.sheets[i]-f.x,f.sheets[i+1]-f.z)+f.sheets[i+2]*.4)
      f.sheets=null
      this.list.push(f)
    }
  }
  step(dt,eye){
    if((this.wait-=dt)<=0){this.wait=LOOK;this.look(eye)}
    const {open}=this
    for(let i=open.length-1;i>=0;i--){
      const f=open[i]
      f.clear=Math.min(1,Math.max(0,f.clear+(f.wanted?dt:-dt)*CLEAR))
      if(f.clear||f.wanted)continue
      open.splice(i,1)
      this.furnish(f.core)
    }
  }
  // The nearest ones are wanted. What is no longer wanted closes first.
  look(eye){
    for(const f of this.open)f.wanted=false
    this.choose(eye)
    for(const f of this.open)this.furnish(f.core)
  }
  furnish(core){
    if(!core?.rooms)return
    const near=core.standing&&this.open.some(f=>f.core===core)
    const shown=near||core.standing&&core.holds.some(m=>!m.rooms&&!m.standing)
    this.block(core,near)
    if(shown===core.open)return
    core.open=shown
    core.structure.revision++
  }
  // Boxes for the furniture, as long as somebody is near.
  block(core,near){
    if(near===!!core.boxes)return
    const {physics}=this,{p,q}=core.structure
    if(near)core.boxes=core.solids.map(h=>physics.solid(h.p.clone().applyQuaternion(q).add(p),h.s,core,q.clone().multiply(h.q)))
    else{
      for(const c of core.boxes)physics.release(c)
      core.boxes=null
    }
  }
  choose(eye){
    for(let n=0;n<MOST;n++){
      let best=null,least=Infinity
      for(const f of this.list){
        const high=Math.abs(f.y-eye.y)
        if(f.wanted||high>H*2.6)continue
        const d=Math.hypot(eye.x-f.x,eye.z-f.z)-f.r
        if(d>REACH||Math.max(0,d)+high*2>=least)continue
        least=Math.max(0,d)+high*2
        best=f
      }
      if(!best)return
      best.wanted=true
      if(!this.open.includes(best)&&this.open.length<MOST)this.open.push(best)
    }
  }
}
