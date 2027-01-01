import {vec,quat,clamp,UP} from '../common.js'
import {blame} from '../score.js'
import {groundAt} from '../world.js'
import {QUARRY,stone} from './quarry-models.js'
import {FRESH,RUBBLE,faceName,muck} from './quarry-rock.js'
import {PITCH,SLIDE} from './quarry-plan.js'

// What becomes of a slab of the face that has lost its hold: six boulders of up to a
// hundred tonnes tumble down, dust rolls out, and at the foot a heap grows that stays.
// Where it stood the fresh rock shows. All of it follows from the structures alone, so
// it is the same for a shot, a bomb, the blast of the quarry and the earthquake.
const CUTS=[[-.26,.84],[.25,.8],[-.24,.5],[.27,.47],[-.27,.17],[.24,.16]]   // shares of its width and height
const FAR=420                    // metres to the player from which two boulders have to do
const MOST=7                     // slabs that break in one step, the others follow
const DROP=.8,GROW=1.5           // seconds until the heap begins to grow, and until it has
const NEXT=PITCH*.9              // metres within which a second fall raises the same heap
const SMALL=.55,STEP=.17,LARGE=1.05   // size of a heap, of what another slab adds, and its limit
const DEPTH=4.1                  // metres that a heap of size 1 lies below the ground at first
const OUT=[1.2,3.4],REACH=OUT[0]+OUT[1]*LARGE   // metres from the face to its middle, by its size
const SHUT=[40,90],WHOLE=11      // metres and seconds that drivers stay away from the dust, half of the road
// Most of what shows on a boulder broke a moment ago and is paler than the old face.
const BOULDERS=[0xb3ada0,0xa39f95,0x9a958a]
const ROLLING=9                  // boulders on the hillside above the road
const BANK=[[-8,1.5],[-.5,-2],[7,1],[13.5,-2.5]] // metres from its middle: a heap from kerb to kerb
const Z=vec(0,0,1),WEST=vec(-1),out=vec(),at=vec()
const near=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)

export class Falls{
  constructor(arena,rocks){
    this.arena=arena
    this.rocks=rocks
    this.seen=rocks.map(s=>s.revision)
    this.queue=[]
    this.heaps=[]
    this.blocks=[]               // the same as obstacles on a street, see corridor.js
    this.fresh=[]                // {model,p,q}: the rock behind slabs that are gone
    this.lost=0
    this.eye=null
  }
  step(){
    const {rocks,seen,queue}=this
    for(let i=0;i<rocks.length;i++)if(rocks[i].revision!==seen[i]){
      seen[i]=rocks[i].revision
      for(const m of rocks[i].members)if(!m.standing&&!m.shed&&m.id.includes('#')&&!m.id.endsWith('~')){m.shed=true;queue.push(m)}
    }
    // Whoever broke the slab answers for its boulders as well.
    for(let n=0;queue.length&&n<MOST;n++){
      const m=queue.shift()
      blame(this.arena,m.structure.unpaid,()=>this.shed(m))
    }
    for(let i=0;i<this.heaps.length;i++)if(this.heaps[i].grows)this.grow(this.heaps[i])
  }
  shed(m){
    const {arena}=this,s=m.structure,{p,s:size,q}=m.shapes[0],centre=p.clone().add(s.p)
    const n=Z.clone().applyQuaternion(q),foot=centre.clone().addScaledVector(n,size.z*.5).setY(centre.y-size.y*.5)
    if(m.wreck)arena.structures.discard(m.wreck)
    const push=m.push??0,far=!!this.eye&&near(this.eye,centre)>FAR
    CUTS.forEach(([x,y],i)=>{
      if(far&&i%3)return
      const w=size.x*arena.range(.38,.47),h=size.y*arena.range(.26,.33),d=Math.min(4.2,size.z*arena.range(.55,.75))
      at.set(x*size.x,(y-.5)*size.y,arena.range(-.1,.35)).applyQuaternion(q).add(centre)
      out.copy(n).multiplyScalar(push*arena.range(.7,1.2)+arena.range(.5,1.6)+y*1.9).add(arena.scatter(.5))
      out.y+=push*.45-y*.8
      this.boulder(at.clone(),q,vec(w,h,d),out,m)
    })
    this.lost++
    this.fresh.push({parts:[stone(faceName(this.lost),FRESH[this.lost%3],{q,k:[1,size.y/9.8,.7]})],
      p:foot.clone().addScaledVector(n,-size.z*.72),q:quat(),drawn:null})
    arena.emit('quarryFall',foot.clone().setY(foot.y+size.y*.4),size.y*.7,n,m)
    this.pile(foot,n)
  }
  boulder(p,q,s,speed,m){
    const {arena}=this,name='qrBoulder'+'ABC'[Math.floor(arena.random()*3)],[,,,w,h,d]=QUARRY[name]
    arena.addRubble({kind:'rubble',active:true,rubble:true,crushed:true,boulder:true,p,q:q.clone(),s,mass:s.x*s.y*s.z*1.9,
      parts:[stone(name,BOULDERS[Math.floor(arena.random()*3)],{k:[s.x*1.1/w,s.y*1.12/h,s.z*1.1/d]})],
      originTower:m.structure,breakUntil:arena.time+.5},speed,false)
  }
  // The hillside beside Quarry Road, loose since the store went up: it comes down over the
  // road and stays there. No car gets to the quarry after that.
  slide(store){
    const {arena}=this,{x,z,from}=SLIDE,p=vec(x,0,z)
    for(let i=0;i<ROLLING;i++){
      at.set(from+arena.range(-5,5),0,z+arena.range(-10,10))
      at.y=groundAt(at.x,at.z)+arena.range(2,4)
      out.set(arena.range(-13,-7),arena.range(0,3),arena.range(-2,2))
      this.boulder(at.clone(),quat(),vec(arena.range(1.8,3.4),arena.range(1.6,2.8),arena.range(1.8,3.2)),out,{structure:store})
    }
    arena.emit('quarryFall',vec(from-12,3,z),9,WEST.clone(),null)
    for(const [u,v] of BANK)this.pile(vec(x+u+REACH,0,z+v),WEST,LARGE)
    arena.alarm?.shut(p,SHUT[0],SHUT[1])
    arena.country?.block('quarry',p,WHOLE)
    arena.emit('notice',p,1,null,{text:'Rock on the quarry road',sub:'No car gets up to the quarry any more',tone:'good'})
  }
  // The heap comes up out of the ground while the dust hides it, and is solid then.
  // One of this size at once, or a little more with every slab.
  pile(foot,n,size=0){
    const {arena}=this,old=this.heaps.find(h=>Math.abs(h.y-foot.y)<2&&near(h.foot,foot)<NEXT)
    const h=old??{foot:foot.clone(),y:foot.y,n:n.clone(),turn:Math.atan2(n.x,n.z)+(arena.random()-.5)*.3,k:SMALL-STEP,name:arena.random()<.5?'qrMuck':'qrMuckB',s:null}
    if(h.k>=LARGE)return
    h.k=size||h.k+STEP
    h.grows=arena.time+DROP
    h.model=[...muck(vec(),h.turn,{name:h.name,k:h.k}).parts]
    h.p??=vec()
    if(!old)this.heaps.push(h)
  }
  place(h,sunk){
    return h.p.copy(h.foot).addScaledVector(h.n,OUT[0]+OUT[1]*h.k).setY(h.y+(h.y<1?.2:0)-sunk*DEPTH*h.k)
  }
  grow(h){
    const {arena}=this,k=(arena.time-h.grows)/GROW
    if(k<0){h.shown=false;return}
    h.shown=true
    this.place(h,1-clamp(k,0,1)**.6)
    if(k<1||this.inside(h))return
    // What lies in it is part of it now.
    for(const o of [...arena.rubble])if(o!==arena.held&&near(o.p,h.p)<6*h.k&&o.p.y-h.y<1.9*h.k&&o.s.y<2.6)arena.remove(o)
    if(h.s)for(const m of h.s.members)if(m.standing)arena.structures.dismount(m)
    h.s=arena.structures.add({name:'Rock fall',category:'structure',area:'quarry',role:'muck',x:h.p.x,y:h.p.y,z:h.p.z,yaw:0,members:[muck(vec(),h.turn,{name:h.name,k:h.k})]})
    h.grows=0
    h.shown=false
    // Its flat edge stops nobody.
    const r=5*h.k
    h.block??=this.blocks[this.blocks.push({a:h.s,p:h.p,x:r,z:r,bottom:h.p.y,moving:false})-1]
    Object.assign(h.block,{a:h.s,x:r,z:r})
    arena.emit('quarrySettled',h.p.clone(),6*h.k,UP,h)
  }
  // Nobody is walled in: it waits while the player stands there.
  inside(h){return !!this.eye&&near(this.eye,h.p)<7*h.k&&this.eye.y-h.y<4}
  draw(scene){
    const {moving,eye}=scene
    this.eye=eye
    for(let i=0;i<this.heaps.length;i++){
      const h=this.heaps[i]
      if(h.shown)moving.place(scene.model(h.model),h.p,STILL)
    }
    for(let i=0;i<this.fresh.length;i++){
      const f=this.fresh[i]
      if(scene.visible(f.p.x-eye.x,f.p.y+5-eye.y,f.p.z-eye.z,9))moving.place(scene.model(f.parts),f.p,f.q)
    }
  }
}
const STILL=quat()
