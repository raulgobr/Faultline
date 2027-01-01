import {vec} from './common.js'
import {clearView,forget,look,near,surroundings} from './soldier-boxes.js'
import {findWay} from './soldier-way.js'
import {groundAt} from './world.js'

// Where a soldier can hide from a given point, and look past the edge of what
// hides him.
const REACH=17
// Less than this does not even cover someone on one knee.
const LOW=.92,TALL=1.95
// Half the width of a body, and the step out from behind the cover.
const BODY=.36,STEP=.44
const SPACING=1.8,SHORTLIST=3

export class Post{
  constructor(){
    this.hide=vec()
    this.peek=vec()
    this.obj=null
    this.x=this.z=0
    this.top=0
    this.tall=false
    // The open side as he faces the enemy: 1 is his right, -1 his left. And
    // where the enemy was when he chose this place.
    this.side=1
    this.tx=this.tz=0
    this.score=Infinity
  }
  copy(b){
    this.hide.copy(b.hide)
    this.peek.copy(b.peek)
    this.obj=b.obj
    this.x=b.x
    this.z=b.z
    this.top=b.top
    this.tall=b.tall
    this.side=b.side
    this.tx=b.tx
    this.tz=b.tz
    this.score=b.score
    return this
  }
  // Cars drive off, walls fall. Then the post is worth nothing.
  get stands(){
    const {obj}=this
    if(!obj)return false
    if(obj.rows)return obj.rows.length>0
    return Math.abs(obj.p.x-this.x)<.7&&Math.abs(obj.p.z-this.z)<.7
  }
}
const trial=new Post(),short=Array.from({length:SHORTLIST},()=>new Post())

// The outline of a box as the enemy sees it has two edges. Hide just inside
// one of them, on the far side, and peek past it. (tx,tz) points at the enemy.
function place(b,tx,tz,side,post){
  const lx=-tz*side,lz=tx*side
  const along=b.ax*tx+b.az*tz,across=-b.az*tx+b.ax*tz
  const edge=b.length*Math.abs(b.ax*lx+b.az*lz)+b.width*Math.abs(b.ax*lz-b.az*lx)
  const at=Math.max(0,edge-BODY)
  // Come from far behind, towards the enemy, and stop where the box begins.
  const far=b.length+b.width+1
  const u=(b.ax*lx+b.az*lz)*at-along*far,v=(b.ax*lz-b.az*lx)*at-across*far
  let entry=0
  if(Math.abs(along)>1e-4)entry=Math.max(entry,(-Math.sign(along)*(b.length+b.gap)-u)/along)
  if(Math.abs(across)>1e-4)entry=Math.max(entry,(-Math.sign(across)*(b.width+b.gap)-v)/across)
  const back=entry-far,out=edge+(b.obj.rows?b.gap:STEP)
  post.hide.set(b.x+lx*at+tx*back,0,b.z+lz*at+tz*back)
  post.peek.set(b.x+lx*out+tx*back,0,b.z+lz*out+tz*back)
  post.obj=b.obj
  post.x=b.obj.p?.x??b.x
  post.z=b.obj.p?.z??b.z
  post.top=b.top
  post.tall=b.top>TALL
  post.side=side
  post.tx=tx
  post.tz=tz
}

function crowded(army,a,p){
  for(const b of army.men){
    if(b===a||b.dead||!b.soldier)continue
    const {post}=b.soldier,q=post.obj?post.hide:b.p
    if(Math.abs(q.x-p.x)<SPACING&&Math.abs(q.z-p.z)<SPACING)return true
  }
  return false
}
function burning(crowd,p){
  if(crowd.nearFire(p))for(const f of crowd.arena.fx.fires)
    if((f.p.x-p.x)**2+(f.p.z-p.z)**2<(f.r+2.2)**2)return true
  return false
}
// Lower is better. A short run comes first, then the distance that the squad
// wants to the enemy, then how much the cover is worth from this angle.
function worth(a,post,threat,ideal,b){
  const run=Math.hypot(post.hide.x-a.p.x,post.hide.z-a.p.z)
  if(run>REACH)return Infinity
  const range=Math.hypot(post.hide.x-threat.x,post.hide.z-threat.z)
  const drop=b.gap*Math.max(0,threat.y-groundAt(post.hide.x,post.hide.z)-post.top)/Math.max(4,range)
  const exposed=post.top-drop<LOW+.14?7:0
  return run*.62+Math.abs(range-ideal)*.7+exposed+b.penalty+(a.soldier.shunned===post.obj?30:0)
}
function free(army,a,post){
  const {crowd}=army
  return !crowded(army,a,post.hide)&&!crowd.occupied(post.hide,.3,post.obj)&&!crowd.occupied(post.peek,.22,post.obj)&&
    !crowd.danger.strip(post.hide.x,post.hide.z)&&!burning(crowd,post.hide)
}
// The best few places, sorted.
function shortlist(army,a,threat,ideal){
  for(const post of short){post.score=Infinity;post.obj=null}
  for(let i=0;i<surroundings.count;i++){
    const b=near[i],x=threat.x-b.x,z=threat.z-b.z,d=Math.sqrt(x*x+z*z)
    if(!b.hides||b.top<LOW||d<3)continue
    for(let side=-1;side<2;side+=2){
      place(b,x/d,z/d,side,trial)
      const score=trial.score=worth(a,trial,threat,ideal,b)
      if(score>=short[SHORTLIST-1].score||!free(army,a,trial))continue
      let k=SHORTLIST-1
      const slot=short[k].copy(trial)
      for(;k>0&&short[k-1].score>score;k--)short[k]=short[k-1]
      short[k]=slot
    }
  }
}

// Finds the best post for this soldier and the way to it. At most three sight
// lines are spent, and only while the step still has some to give. A place
// without a view is better than none.
export function findPost(army,a,threat,ideal){
  const {crowd}=army,s=a.soldier
  look(crowd,a.p,REACH)
  shortlist(army,a,threat,ideal)
  let blind=null
  s.post.obj=null
  for(const post of short){
    if(!post.obj)break
    if(!findWay(a.p,post.hide,s.way))continue
    if(army.rays>0){
      army.rays--
      if(!clearView(crowd,post.peek.x,1.42,post.peek.z,threat)){blind??=post;continue}
    }
    s.post.copy(post)
    break
  }
  if(!s.post.obj&&blind)s.post.copy(blind)
  s.steps=s.post.obj?findWay(a.p,s.post.hide,s.way):0
  s.step=0
  for(const post of short)post.obj=null
  forget()
  return s.steps>0
}
// The way to a comrade, or to any other place close by.
export function planWay(crowd,a,goal){
  const s=a.soldier
  look(crowd,a.p,REACH)
  s.steps=findWay(a.p,goal,s.way)
  s.step=0
  forget()
  return s.steps>0
}
