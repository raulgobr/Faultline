import {PITCH} from './common.js'
import {AREAS,mainGrid,northGrid} from './world.js'

// Gas and water under the streets. Every street has one pipe of each, on either
// side of its middle, and they join where two streets cross. Nothing is stored
// per metre: a table says which streets there are, the rest follows from the
// lattice.
//   axis 0 runs along z, axis 1 along x    line   number of the street
//   n      the stretch between the crossings n and n+1
const SIZE=64,HALF=32
// The covers of the manholes lie on the gas side, see street-plan.js.
const SIDE_OF={gas:[-1.8,1.8],water:[2.55,-2.55]}
// Shafts of the gas line. One in six has the cover that the street shows.
export const SHAFT=PITCH/6
const FIRST=7.3
const slot=(line,n)=>(line+HALF)*SIZE+n+HALF
const within=v=>v>=-HALF&&v<HALF

export class PipeNet{
  // `areas` names the districts of this city, as arena.areas does.
  constructor(areas=AREAS,north=true){
    this.streets=[new Uint8Array(SIZE*SIZE),new Uint8Array(SIZE*SIZE)]
    this.grid(mainGrid)
    if(north)this.grid(northGrid)
    for(const area of areas)for(const [axis,line,from,to] of area.streets)this.lay(axis,line,from,to)
  }
  grid({left,right,top,bottom}){
    for(let i=left;i<=right;i++)this.lay(0,i,top,bottom)
    for(let i=top;i<=bottom;i++)this.lay(1,i,left,right)
  }
  lay(axis,line,from,to){for(let n=from;n<to;n++)this.streets[axis][slot(line,n)]=1}
  has(axis,line,n){return within(line)&&within(n)&&this.streets[axis][slot(line,n)]===1}

  // The point of a pipe closest to x and z, or null when it is out of reach.
  near(kind,x,z,reach){
    let best=null
    for(let axis=0;axis<2;axis++){
      const side=SIDE_OF[kind][axis],across=axis?z:x,along=axis?x:z
      const line=Math.round((across-side)/PITCH),d=Math.abs(across-side-line*PITCH)
      if(d>reach||best&&best.d<=d||!this.has(axis,line,Math.floor(along/PITCH)))continue
      best={axis,line,d,x:axis?x:line*PITCH+side,z:axis?line*PITCH+side:z}
    }
    return best
  }
  // The shafts along the gas line from a point on it, the nearest first: up to
  // `count` of them in the direction `sign`, as far as the street goes.
  shafts({axis,line,x,z},sign,count){
    const along=axis?x:z,side=SIDE_OF.gas[axis],out=[]
    let k=Math.round((along-FIRST)/SHAFT)
    while(out.length<count){
      k+=sign
      const at=FIRST+k*SHAFT
      if(!this.has(axis,line,Math.floor(at/PITCH)))break
      if(Math.abs(at-along)<SHAFT*.45)continue
      out.push(axis?{x:at,z:line*PITCH+side}:{x:line*PITCH+side,z:at})
    }
    return out
  }
}
