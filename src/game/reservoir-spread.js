// Least cost from some cells of a grid to all others over their eight neighbours: the
// way of a brook along the lowest ground, or the time that a wave takes.
const S=Math.SQRT2
const SIDES=[[-1,0,1],[1,0,1],[0,-1,1],[0,1,1],[-1,-1,S],[1,-1,S],[-1,1,S],[1,1,S]]

class Heap{
  constructor(){
    this.keys=[]
    this.cells=[]
  }
  get size(){return this.keys.length}
  push(key,cell){
    const {keys,cells}=this
    let i=keys.length
    for(;i;){
      const up=(i-1)>>1
      if(keys[up]<=key)break
      keys[i]=keys[up]
      cells[i]=cells[up]
      i=up
    }
    keys[i]=key
    cells[i]=cell
  }
  // The cell with the smallest key.
  pop(){
    const {keys,cells}=this,top=cells[0],key=keys.pop(),cell=cells.pop(),n=keys.length
    if(!n)return top
    let i=0
    for(let k=1;k<n;k=2*i+1){
      if(k+1<n&&keys[k+1]<keys[k])k++
      if(keys[k]>=key)break
      keys[i]=keys[k]
      cells[i]=cells[k]
      i=k
    }
    keys[i]=key
    cells[i]=cell
    return top
  }
}

// `starts` are pairs of a cell and its cost, price(from,to,steps) is what it costs to
// go on, and visit(cell,from,steps) sees every cell once, the cheapest first. It gives
// way now and then, so that a game can go on meanwhile; whole() does it in one go.
const TURN=320
export const whole=work=>{
  for(;;){
    const {done,value}=work.next()
    if(done)return value
  }
}
export function* spread(nx,nz,starts,price,visit){
  const cost=new Float32Array(nx*nz).fill(Infinity),from=new Int32Array(nx*nz).fill(-1),far=new Float32Array(nx*nz)
  const done=new Uint8Array(nx*nz),heap=new Heap()
  for(const [n,c] of starts){
    cost[n]=c
    heap.push(c,n)
  }
  for(let turn=1;heap.size;turn++){
    if(turn%TURN===0)yield
    const n=heap.pop()
    if(done[n])continue
    done[n]=1
    visit?.(n,from[n],far[n])
    const i=n%nx,j=(n-i)/nx
    for(const [u,v,steps] of SIDES){
      const x=i+u,z=j+v
      if(x<0||z<0||x>=nx||z>=nz)continue
      const m=z*nx+x
      if(done[m])continue
      const c=cost[n]+price(n,m,steps)
      if(!(c<cost[m]))continue
      cost[m]=c
      from[m]=n
      far[m]=steps
      heap.push(c,m)
    }
  }
  return {cost,from}
}
