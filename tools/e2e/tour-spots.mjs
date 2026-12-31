// Places to stand and ways to walk, found inside the page with rays. Each of these
// functions is sent to the page as it is, so it may use only its argument and __tour.

// A place on the ground from which most of something tall can be seen, if `within` is
// given between these edges: left, right, top, bottom.
export const outlook=({p:[x,y,z],high,wide,within})=>{
  const inside=(u,v)=>!within||u>within[0]&&u<within[1]&&v>within[2]&&v<within[3]
  const far=Math.max(40,Math.min(150,high*1.4+wide))
  let best=null
  for(const r of [far,far*.7,far*1.35])for(let i=0;i<24;i++){
    const a=i*Math.PI/12,u=x+Math.sin(a)*r,v=z+Math.cos(a)*r
    if(!inside(u,v)||__tour.overWater(u,v)||__tour.look([u,45,v],[u,1.3,v]))continue
    const free=[.2,.45,.7,.95].filter(h=>__tour.clear([u,1.9,v],[x,y+high*h,z],wide+7)).length
    if(free&&(!best||free>best.free))best={free,at:[u,v],r}
  }
  return best
}

// Which inner columns of a house carry it, and the shortest way on foot from here
// to where the next one is within an arm's reach. `used`: the bays that have a
// charge already. Walls, shelves and closed doors are in the way, as in the game.
export const columnWay=([index,used])=>{
  const {arena,player:{eye}}=__tour.run(),b=arena.city.towers.find(b=>b.index===index),row=b.rows[0]
  const STEP=.7,floor=b.base,low=floor+.5,high=floor+1.45
  const posts=row.tiles.map((tile,n)=>({n,tile,post:tile.parts.find(a=>a.pillar&&!a.cutFrom)}))
    .filter(({n,tile,post})=>tile.alive&&post&&tile.strength>=2&&!used.includes(n)).map(({n,post})=>({n,p:[post.p.x,floor+1.4,post.p.z]}))
  const clear=(ax,az,bx,bz)=>{
    const l=Math.hypot(bx-ax,bz-az)||1,nx=-(bz-az)/l*.4,nz=(bx-ax)/l*.4
    for(const side of [-1,0,1])for(const y of [low,high])
      if(__tour.look([ax+nx*side,y,az+nz*side],[bx+nx*side,y,bz+nz*side]))return false
    return true
  }
  // The box of the solver is wider than the post that is drawn.
  const reach=(x,z)=>posts.find(({p})=>Math.hypot(p[0]-x,p[2]-z)<3&&Math.hypot(p[0]-x,p[2]-z)>.9&&__tour.clear([x,eye.y,z],p,1.1))
  const key=(i,j)=>i*1000+j,queue=[[0,0]],from=new Map([[0,null]]),at=(i,j)=>[eye.x+i*STEP,eye.z+j*STEP]
  const inside=(x,z)=>Math.abs(x-b.x)<b.w/2+3&&Math.abs(z-b.z)<b.d/2+3
  for(let q=0;q<queue.length&&q<2600;q++){
    const [i,j]=queue[q],[x,z]=at(i,j),goal=reach(x,z)
    if(goal){
      const way=[]
      for(let k=key(i,j);k!==null;k=from.get(k)){
        const u=Math.round(k/1000)
        way.unshift(at(u,k-u*1000))
      }
      // Straight on wherever nothing is in the way.
      const path=[way[0]]
      for(let n=1;n<way.length;n++)if(n===way.length-1||!clear(...path.at(-1),...way[n+1]))path.push(way[n])
      return {n:goal.n,p:goal.p,path:path.slice(1).map(([x,z])=>[x,0,z]),steps:q}
    }
    for(const [di,dj] of [[1,0],[-1,0],[0,1],[0,-1]]){
      const u=i+di,v=j+dj,k=key(u,v),[tx,tz]=at(u,v)
      if(from.has(k)||!inside(tx,tz)||!clear(x,z,tx,tz))continue
      from.set(k,key(i,j))
      queue.push([u,v])
    }
  }
  return {n:null,left:posts.length,steps:queue.length}
}
