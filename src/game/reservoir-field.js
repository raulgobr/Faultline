import {clamp} from './common.js'
import {WATER,groundAt} from './world.js'
import {spread,whole} from './reservoir-spread.js'
import {RESERVOIR} from './terrain.js'
import {CREST,LEVEL,RADIUS,SIDE,STEP,angleAt,innerRadius,radiusAt} from './reservoir-plan.js'

// The water of the valley: the lake, and what comes down when the wall breaks. A
// grid of columns of water over the ground, each with a depth, and with the speed
// through its eastern and its southern side. Water runs from where its surface is
// higher, over any ground that is lower than it: that is the whole model, and the lake
// that runs out through a gap follows from it. Nothing runs here until something
// changes: the lake at rest is one number. The wave that runs down the valley is ahead
// of all this, see reservoir-front.js; it lies over these levels as `front`.
export const CELL=5
// From the basin in the mountains to the channel, and in the east as far as the hamlet
// of Goldfield. Water that runs by itself stays in the columns of the valley.
export const AREA={left:380,top:-1640,nx:116,nz:160}
const VALLEY=48
const {left,top,nx,nz}=AREA,COUNT=nx*nz
export const TICK=.05                   // seconds of one round of it
const G=9.81,FASTEST=21,ROUGH=.02,DRY=.02,CARRY=.97
const SEEPS=.5                         // metres of water that the ground still swallows
const LAKE_END=RESERVOIR.dam.z+10       // north of this row lies the lake
const SPREAD=1.42                       // the rim of the basin, see terrain.js
const BROOK_DEEP=.55,BROOK_WIDE=7.5     // metres of water over its bed, and to each side of it
const SPRING=[507,-1342]                // where the brook leaves the foot of the wall
// The grid runs down to this row. What gets there goes on as a stream in the brook.
export const RUNS=Math.round((-1240-top)/CELL)
const THINS=Math.round((-1305-top)/CELL)

export const column=x=>clamp((x-left)/CELL-.5,0,nx-1.001)
export const line=z=>clamp((z-top)/CELL-.5,0,nz-1.001)
export const cellOf=(x,z)=>(line(z)+.5|0)*nx+(column(x)+.5|0)
export const inArea=(x,z)=>x>left&&x<left+nx*CELL&&z>top&&z<top+nz*CELL

export class ReservoirField{
  constructor(){
    this.bed=new Float32Array(COUNT)
    this.deep=new Float32Array(COUNT)
    this.east=new Float32Array(COUNT)      // m/s through the side towards the next column
    this.south=new Float32Array(COUNT)
    this.runEast=new Float32Array(COUNT)   // metres of depth that go through it in one round
    this.runSouth=new Float32Array(COUNT)
    this.sea=new Uint8Array(COUNT)
    this.lake=new Uint8Array(COUNT)
    // Deepest water that a place has seen since the wall broke, for mud and stains.
    this.high=new Float32Array(COUNT)
    this.wall=[]                           // {n, k, floor}: cells below the wall
    this.ground=new Float32Array(COUNT)
    // Air in the water, from 0 to 1, where it falls or runs fast.
    this.foam=new Float32Array(COUNT)
    this.level=LEVEL
    this.revision=0
    this.shown=false
    this.clock=0
    this.awake=false
    this.lay()
  }
  lay(){
    const {bed,ground,sea,wall}=this
    for(let j=0,n=0;j<nz;j++)for(let i=0;i<nx;i++,n++){
      const x=left+(i+.5)*CELL,z=top+(j+.5)*CELL,y=ground[n]=bed[n]=groundAt(x,z)
      if(y<WATER&&z>LAKE_END){sea[n]=1;this.deep[n]=WATER-y}
      if(i>=VALLEY||z>LAKE_END+60)continue
      const r=radiusAt(x,z),a=angleAt(x,z)
      if(r<RADIUS+1&&r>innerRadius(CREST)-2.2&&Math.abs(a)<(SIDE+.6)*STEP){
        wall.push({n,k:clamp(Math.round(a/STEP),-SIDE,SIDE)})
        bed[n]=Math.max(y,CREST+1.6)
      }
    }
    this.brook()
    this.pour()
  }
  // The brook at rest follows the lowest ground from the wall to the channel. Its bed
  // goes up and down, so the water stands before every sill of it: from the mouth
  // upwards the surface never falls.
  brook(){
    const {bed,ground,sea,deep,foam}=this,mouths=[],first=cellOf(...SPRING)
    for(let n=0;n<COUNT;n++)if(sea[n]&&n%nx<VALLEY)mouths.push([n,0])
    const {from}=whole(spread(nx,nz,mouths,(n,m,steps)=>bed[m]===ground[m]&&m%nx<VALLEY?steps*(.02+Math.max(0,ground[m]-WATER)**2):Infinity))
    const way=[]
    for(let n=first;n>=0;n=from[n])way.push(n)
    this.course=way
    let surface=WATER
    for(let w=way.length-1;w>=0;w--){
      const n=way[w],before=surface,x=left+(n%nx+.5)*CELL,z=top+(Math.floor(n/nx)+.5)*CELL
      surface=Math.max(surface,ground[n]+BROOK_DEEP)
      for(let v=-2;v<=2;v++)for(let u=-2;u<=2;u++){
        const m=n+v*nx+u
        if(sea[m]||bed[m]!==ground[m]||ground[m]>=surface-.03||Math.hypot(u,v)*CELL>BROOK_WIDE)continue
        deep[m]=Math.max(deep[m],surface-ground[m])
        foam[m]=Math.max(foam[m],Math.min(.5,(surface-before)*2))
      }
      if(n===cellOf(508,-1260))this.ford={x,z,level:surface}
    }
    this.stream=surface
  }
  // The lake: everything that hangs together with its middle below the level.
  pour(){
    const {bed,deep,lake}=this,first=cellOf(RESERVOIR.x,RESERVOIR.z),open=[first],{x,z,rx,rz}=RESERVOIR
    lake.fill(0)
    lake[first]=1
    while(open.length){
      const n=open.pop(),i=n%nx,j=(n-i)/nx
      deep[n]=Math.max(0,this.level-bed[n])
      for(const [m,ok] of [[n-1,i>0],[n+1,i<nx-1],[n-nx,j>0],[n+nx,j<nz-1]]){
        if(!ok||lake[m]||bed[m]>=this.level)continue
        const px=left+(m%nx+.5)*CELL,pz=top+(Math.floor(m/nx)+.5)*CELL
        if(pz>LAKE_END+20||Math.hypot((px-x)/rx,(pz-z)/rz)>SPREAD)continue
        lake[m]=1
        open.push(m)
      }
    }
    this.revision++
  }
  // What the wall still holds back: `sill(k)` is the height above which water gets
  // through in a column of blocks, `share` how much of its width is open there.
  open(sill){
    const {bed,ground,wall}=this
    for(const c of wall)bed[c.n]=Math.max(ground[c.n],sill(c.k))
  }
  // What lay in the brook and the channel before is not the wave.
  wake(){
    this.still=this.deep.slice()
    this.awake=true
    this.scour()
  }
  // The rush digs itself a bed through the silt of the lake, or a pool would stay
  // behind every sill of it.
  scour(){
    const {bed,lake}=this,{x,z,dam}=RESERVOIR
    for(let n=0;n<COUNT;n++){
      if(!lake[n])continue
      const px=left+(n%nx+.5)*CELL,pz=top+(Math.floor(n/nx)+.5)*CELL
      if(pz<z-35)continue
      const along=clamp((dam.z-pz)/(dam.z-z),0,1),off=Math.abs(px-(dam.x+(x-dam.x)*along))
      bed[n]=Math.min(bed[n],1.5+5*along+Math.max(0,off-22)*.55)
    }
  }
  // What is left lies still: the level of the lake is that of the pool in its middle.
  sleep(){
    this.awake=false
    // The meadows drain, only their hollows keep some of it.
    for(let n=THINS*nx;n<RUNS*nx;n++)if(!this.lake[n])this.deep[n]=Math.max(this.still[n],this.deep[n]-.3)
    this.east.fill(0)
    this.south.fill(0)
    this.foam.fill(0)
    const n=cellOf(RESERVOIR.x,RESERVOIR.z)
    this.level=this.bed[n]+this.deep[n]
    this.revision++
  }
  // At rest the whole lake goes up and down as one.
  rest(level){
    if(Math.abs(level-this.level)<.002)return
    this.level=level
    this.pour()
  }

  // Depth, level and speed at a place, from the four cells around it.
  depthAt(x,z){
    if(!inArea(x,z))return 0
    const level=this.levelAt(x,z)
    return level===-Infinity?0:Math.max(0,level-groundAt(x,z))
  }
  // The surface in metres above the street, -Infinity where it is dry.
  levelAt(x,z){
    if(!inArea(x,z))return -Infinity
    const calm=this.calmAt(x,z)
    return this.front?Math.max(calm,this.front.levelAt(x,z,groundAt(x,z))):calm
  }
  // Without the wave. The sea in the channel is left to the harbour as long as it lies
  // at its own level.
  calmAt(x,z){
    const {deep,bed,sea}=this,u=column(x),v=line(z),i=u|0,j=v|0,a=u-i,b=v-j,n=j*nx+i
    let sum=0,share=0
    for(let k=0;k<4;k++){
      const m=n+(k&1)+(k>>1)*nx,w=(k&1?a:1-a)*(k>>1?b:1-b)
      if(deep[m]<=DRY)continue
      if(sea[m]&&deep[m]+bed[m]<WATER+.12)continue
      sum+=(deep[m]+bed[m])*w
      share+=w
    }
    return share>.25?sum/share:-Infinity
  }
  flowAt(x,z,out){
    if(!inArea(x,z)||!this.awake)return out.set(0,0,0)
    if(this.front?.levelAt(x,z,groundAt(x,z))>this.calmAt(x,z))return this.front.flowAt(x,z,out)
    const n=cellOf(x,z),i=n%nx
    return out.set((this.east[n]+(i?this.east[n-1]:0))*.5,0,(this.south[n]+(n>=nx?this.south[n-nx]:0))*.5)
  }

  // Runs in rounds of its own length. True if there was one.
  step(dt){
    this.clock+=dt
    if(this.clock<TICK)return false
    this.clock-=TICK
    this.push()
    this.move()
    this.revision++
    return true
  }
  get late(){return clamp(this.clock/TICK,0,1)}
  // Speeds from the slope of the surface, and from the speed of the water behind:
  // without that a front would have to start anew in every cell.
  push(){
    const {bed,deep,east,south,runEast,runSouth}=this,k=TICK/CELL
    const side=(n,m,speed,behind,ahead)=>{
      const a=deep[n],b=deep[m]
      if(a<=DRY&&b<=DRY)return 0
      const above=a+bed[n],over=b+bed[m]
      if(above>=over?above<=bed[m]+DRY:over<=bed[n]+DRY)return 0
      if(b<=DRY&&behind>speed)speed=behind*CARRY
      else if(a<=DRY&&ahead<speed)speed=ahead*CARRY
      else speed-=speed>0?speed*k*(speed-behind):-speed*k*(speed-ahead)
      const through=Math.min(Math.max(above,over)-Math.max(bed[n],bed[m]),(above>=over?a:b)+.5)
      const v=(speed+G*k*(above-over))/(1+TICK*ROUGH*Math.abs(speed)/Math.max(.3,through))
      return v>FASTEST?FASTEST:v<-FASTEST?-FASTEST:v
    }
    for(let j=0;j<RUNS;j++)for(let i=0,n=j*nx;i<VALLEY;i++,n++){
      if(i<VALLEY-1){
        const v=east[n]=side(n,n+1,east[n],i?east[n-1]:0,i<VALLEY-2?east[n+1]:0),up=v>0?n:n+1
        runEast[n]=v?v*k*Math.max(0,Math.min(deep[up],deep[up]+bed[up]-Math.max(bed[n],bed[n+1]))):0
      }
      if(j<RUNS-1){
        const v=south[n]=side(n,n+nx,south[n],j?south[n-nx]:0,j<nz-2?south[n+nx]:0),up=v>0?n:n+nx
        runSouth[n]=v?v*k*Math.max(0,Math.min(deep[up],deep[up]+bed[up]-Math.max(bed[n],bed[n+nx]))):0
      }
    }
  }
  // No column gives more than it has. The edges of the map let everything out.
  move(){
    const {bed,deep,runEast,runSouth,still,high,foam}=this
    for(let j=0;j<RUNS;j++)for(let i=0,n=j*nx;i<VALLEY;i++,n++){
      const out=Math.max(0,runEast[n])+Math.max(0,runSouth[n])+(i?Math.max(0,-runEast[n-1]):0)+(j?Math.max(0,-runSouth[n-nx]):0)
      if(out<=deep[n]||!out)continue
      const keep=deep[n]/out
      if(runEast[n]>0)runEast[n]*=keep
      if(runSouth[n]>0)runSouth[n]*=keep
      if(i&&runEast[n-1]<0)runEast[n-1]*=keep
      if(j&&runSouth[n-nx]<0)runSouth[n-nx]*=keep
    }
    for(let j=0;j<RUNS;j++){
      // Down the valley less and less of it is left: there the wave has taken over.
      const thin=j>THINS?TICK*3*((j-THINS)/(RUNS-THINS))**2:0
      for(let i=0,n=j*nx;i<VALLEY;i++,n++){
        let d=deep[n]-runEast[n]-runSouth[n]+(i?runEast[n-1]:0)+(j?runSouth[n-nx]:0)
        if(i===0||j===0||i===VALLEY-1)d=0
        else if(thin&&d>still[n])d-=(d-still[n])*thin
        // A film of water seeps into the ground.
        else if(d<SEEPS&&d>still[n])d-=TICK*.03
        deep[n]=d<0?0:d
        if(d>high[n])high[n]=d
        // Fast and steep water takes up air, and gives it back within seconds.
        const rush=Math.abs(runEast[n])+Math.abs(runSouth[n]),speed=d>DRY?rush/d*CELL/TICK:0
        foam[n]=d>DRY?foam[n]*(1-TICK*.42)+Math.min(1,Math.max(0,speed-3.5)/11)*TICK*1.5*(1-foam[n]):0
      }
    }
  }
  // What the picture needs, four numbers for each cell: height of the surface, air in
  // it and its way. A dry cell beside water takes over its level if its ground is
  // higher, so that the shore is where the ground comes out of the water; before a
  // front the surface goes down to the ground.
  picture(){
    const {bed,ground,deep,foam,east,south,sea,lake}=this,out=this.view??=new Float32Array(COUNT*4),{level}=this
    const wall=this.shut??=new Uint8Array(COUNT)
    for(const c of this.wall)wall[c.n]=1
    // Only the valley changes. What lies east of it is set down once.
    const across=this.shown?VALLEY+1:nx
    this.shown=true
    for(let j=0;j<nz;j++)for(let i=0,n=j*nx;i<across;i++,n++){
      const k=n*4,d=deep[n]
      if(d>DRY){
        out[k]=bed[n]+d
        out[k+1]=foam[n]
        out[k+2]=(east[n]+(i?east[n-1]:0))*.5
        out[k+3]=(south[n]+(j?south[n-nx]:0))*.5
        continue
      }
      let high=-Infinity
      for(let v=j?-1:0;v<=(j<nz-1?1:0);v++)for(let u=i?-1:0;u<=(i<nx-1?1:0);u++){
        const m=n+u+v*nx
        if(deep[m]>DRY)high=Math.max(high,deep[m]+bed[m])
      }
      // Two cells of the wall lie between the lake and the air.
      if(wall[n]&&high<level-3&&!this.awake)high=level
      out[k]=high>ground[n]?wall[n]||bed[n]>=high-.4?high:ground[n]-.35:high===-Infinity?ground[n]-1.2:high
      // Far from any water: the sheet is not drawn there at all, see materials/reservoir.js.
      out[k+1]=high===-Infinity?-4:this.awake?.5:0
      out[k+2]=out[k+3]=0
    }
    return out
  }
  // Whether there is water in a cell or beside it as long as the wall stands.
  near(i,j){
    for(let v=-1;v<=1;v++)for(let u=-1;u<=1;u++){
      const x=i+u,z=j+v
      if(x<0||z<0||x>=nx||z>=nz)continue
      const n=z*nx+x
      if(this.lake[n]||!this.sea[n]&&this.deep[n]>DRY)return true
    }
    return false
  }
  // What is left of the lake, from 1 to 0.
  get left(){
    let sum=0,full=0
    for(let n=0;n<RUNS*nx;n++)if(this.lake[n]){
      sum+=this.deep[n]
      full+=Math.max(0,LEVEL-this.bed[n])
    }
    return full?sum/full:0
  }
}
