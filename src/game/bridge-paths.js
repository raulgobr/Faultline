// Cells are stored as four lanes with two halves each. For edge
// traversal, lay them out as successive rows of four across the bridge.
const index=(u,i)=>8*u.index+4*(i%2)+(i>>1)

// Trace shared edges back to an abutment, a pier bearing or a cable
// socket. Each cell enters the queue at most once per structural change.
export function deckSupports(b){
  const count=8*b.deck.length
  const grid=b.supportGrid??=new Uint8Array(count)
  const queue=b.supportQueue??=new Uint16Array(count)
  let head=0,tail=0
  const visit=i=>{
    if(grid[i]!==1)return
    grid[i]=2
    queue[tail++]=i
  }
  grid.fill(0)
  for(const u of b.deck){
    if(!u.standing)continue
    for(let i=0;i<8;i++){
      if(!u.cells[i].alive)continue
      const n=index(u,i)
      grid[n]=1
      if(n<4||n>=count-4||u.pylon?.footing.standing)visit(n)
    }
    for(const stay of u.stays){
      if(!stay?.standing)continue
      const i=(stay.sign<0?0:6)+(stay.anchor.z<0?1:0)
      visit(index(u,i))
    }
  }
  while(head<tail){
    const n=queue[head++]
    if(n%4)visit(n-1)
    if(n%4!==3)visit(n+1)
    if(n>=4)visit(n-4)
    if(n<count-4)visit(n+4)
  }
  for(const u of b.deck){
    if(!u.standing)continue
    u.attachedMask=0
    u.detachedMask=0
    for(let i=0;i<8;i++){
      const state=grid[index(u,i)]
      if(state===2)u.attachedMask|=1<<i
      if(state===1)u.detachedMask|=1<<i
    }
  }
}

// A lane change requires two adjacent lanes across two consecutive
// half-rows. Never jump diagonally between patches touching at a point.
export function blockedPanel(b){
  let reachable=15,previous=15,straight=15
  for(const u of b.deck){
    if(!u.standing)return u
    for(let j=0;j<2;j++){
      let lanes=0
      for(let i=0;i<4;i++)if(u.cells[2*i+j].alive)lanes|=1<<i
      const source=straight&lanes
      straight=reachable&lanes
      const adjacent=(source<<1|source>>1)&lanes&previous
      reachable=straight|adjacent
      if(!reachable)return u
      previous=lanes
    }
  }
  return null
}
