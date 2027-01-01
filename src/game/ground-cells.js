import {Batch} from './batches.js'
import {slight} from './afar.js'

// Roads, pavements, quays and everything else that lies fixed on the ground.
// Six in seven of these parts are markings, kerbs and gratings, which nobody can
// see from a few hundred metres. They are in the lists only around the player, so
// the ground of a district costs next to nothing until he comes near.
const CELL=112
const reaches=[190,290,400],MARGIN=30   // metres at low, medium and high detail
// What is larger than this lies below its neighbours and comes first: far away
// two heights share one number of the depth buffer, and the later one is seen.
const SHEET=100
const draft=new Batch()
const byRank=(a,b)=>a.rank-b.rank||a.x-b.x||a.z-b.z
const beside=(d,half)=>Math.max(0,Math.abs(d)-half)**2

export class GroundCells{
  constructor(){this.cells=[]}
  // Hands every part to its square, the plain ones to the card at once.
  setup(fixed,terrain){
    terrain.empty()
    const cells=new Map(),sheets={rank:0,x:0,z:0,parts:[]}
    this.cells=[]
    for(const a of fixed){
      if(a.sector!==undefined)continue
      if(Math.max(a.s.x,a.s.z)>SHEET&&!slight(a)){sheets.parts.push(a);continue}
      const i=Math.floor(a.p.x/CELL),j=Math.floor(a.p.z/CELL),key=i*65536+j
      let cell=cells.get(key)
      if(!cell){
        cells.set(key,cell={x:(i+.5)*CELL,z:(j+.5)*CELL,half:CELL*.5,wide:[],fine:[],near:false,plain:{rank:1,x:i,z:j},trim:{rank:2,x:i,z:j}})
        this.cells.push(cell)
      }
      const list=slight(a)?cell.fine:cell.wide
      list.push(a)
      const reach=Math.max(a.s.x,a.s.y,a.s.z)*.5
      cell.half=Math.max(cell.half,Math.abs(a.p.x-cell.x)+reach,Math.abs(a.p.z-cell.z)+reach)
    }
    terrain.put(sheets,pack(sheets.parts))
    for(const cell of this.cells)terrain.put(cell.plain,pack(cell.wide))
  }
  place(terrain,eye,detail){
    const reach=reaches[detail],height=Math.max(0,eye.y)**2
    for(const cell of this.cells){
      const d=beside(cell.x-eye.x,cell.half)+beside(cell.z-eye.z,cell.half)+height
      const near=d<(reach+(cell.near?MARGIN:0))**2
      if(near===cell.near)continue
      cell.near=near
      terrain.put(cell.trim,near?pack(cell.fine):null)
    }
    terrain.arrange(byRank)
  }
}
function pack(parts){
  draft.reset().parts(parts)
  return draft
}
