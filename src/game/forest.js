import {NATURE} from './world.js'
import {CELL,cellOf,placeTrees} from './forest-place.js'
import {Pieces,STAYS} from './forest-pieces.js'
import {ForestView} from './forest-view.js'
import {Trunks} from './forest-solid.js'
import {Falls} from './forest-fall.js'
import {hear,watch,weaken} from './forest-harm.js'
import {KIND_NAMES,massOf,trunkOf} from './forest-models.js'

// The woods of the open country. A system of systems.js: arena.forest.
//   trees      {count, x, y, z, size, kind, state}, see forest-place.js
//   near(x,z,r,each)  each(i) for every tree whose foot is within r metres
//   burn(i), char(i)  it burns, it is black: for wildfire.js
//   fell(i,dir)       it falls that way
//   revision   changes with every tree that looks different or lies elsewhere
// Where they stand: forest-place.js. What they break into: forest-pieces.js. How they
// are drawn: forest-view.js. Who can run into them: forest-solid.js. How they fall:
// forest-fall.js, and why: forest-harm.js.
export const STANDS=0,BURNS=1,BURNT=2,DOWN=3,GONE=4
const FLAMES=[20,40]          // seconds that a tree burns
const COOLS=9                 // seconds until a black tree glows an eighth less
const RUINED=.3               // share of the burnt ones that do not stay up
const THICK=.2                // metres: a trunk of this radius takes one whole hit

export class Forest{
  constructor(arena,player){
    this.name='forest'
    this.arena=arena
    this.player=player
    this.trees=placeTrees()
    this.pieces=new Pieces(this.trees)
    this.poses=new Map()          // [x,y,z, x,y,z,w] of a tree that does not stand any more
    this.torn=new Set()           // stumps that are not in the ground any more
    this.burning=[]               // {i, from, until}
    this.glowing=[]               // {i, next}
    this.revision=0
    this.view=null
    this.seed=1
    this.trunks=new Trunks(this)
    this.falls=new Falls(this)
    this.struck=(_,o)=>this.trunks.part(o)
    this.loosened=o=>this.falls.loosen(o)
    this.nicked=nicked(this)
    this.recycle=j=>this.vanish(j)
    arena.physics.woods=this.trunks
  }
  random(){
    this.seed=this.seed*16807%2147483647
    return this.seed/2147483647
  }
  // 0 green, 1 in flames, 2 black: which model it has, standing or not.
  look(i){return this.trees.state[i]===BURNS?1:this.pieces.black[i]?2:0}
  burnt(i){return this.pieces.black[i]===1}
  kindOf(i){return KIND_NAMES[this.trees.kind[i]]}
  massOf(i){return massOf(KIND_NAMES[this.trees.kind[i]],this.trees.size[i])/1000*(this.pieces.black[i]?.6:1)}
  trunkOf(i){return trunkOf(KIND_NAMES[this.trees.kind[i]],this.trees.size[i])}
  near(x,z,r,each){
    const {first,x:xs,z:zs}=this.trees
    if(z-r>NATURE.bottom||z+r<NATURE.top)return
    for(let a=x-r;;a=Math.min(a+CELL,x+r)){
      for(let b=z-r;;b=Math.min(b+CELL,z+r)){
        const c=cellOf(a,b)
        for(let i=first[c];i<first[c+1];i++)if((xs[i]-x)**2+(zs[i]-z)**2<=r*r)each(i)
        if(b>=z+r)break
      }
      if(a>=x+r)break
    }
  }

  // --- fire -----------------------------------------------------------------------
  burn(i){
    const {state}=this.trees,{black,fine}=this.pieces
    if(state[i]!==STANDS||black[i])return false
    const from=this.arena.time
    state[i]=BURNS
    fine[i]=1
    this.burning.push({i,from,until:from+FLAMES[0]+this.random()*(FLAMES[1]-FLAMES[0])})
    this.changed(i)
    return true
  }
  char(i){
    const {state}=this.trees,{black,fine}=this.pieces
    if(state[i]===GONE)return
    // The blast has taken its branches while it was burning.
    if(black[i]){
      if(state[i]!==BURNS)return
      black[i]=1
      state[i]=BURNT
      return this.changed(i)
    }
    black[i]=1
    fine[i]=8
    this.glowing.push({i,next:this.arena.time+COOLS})
    if(state[i]<DOWN)state[i]=BURNT
    this.changed(i)
    // The fire has eaten through some of them.
    if(state[i]===BURNT&&this.random()<RUINED)weaken(this,i)
  }
  // The flames climb, and afterwards the glow dies away. A part of them in each step.
  smoulder(){
    const {burning,glowing,arena:{time},trees:{state},pieces:{fine,black}}=this
    for(let k=burning.length-1-this.arena.physics.steps%4;k>=0;k-=4){
      const {i,from,until}=burning[k]
      if(time>=until||state[i]!==BURNS){
        burning[k]=burning.at(-1)
        burning.pop()
        this.char(i)
        continue
      }
      const climbed=1+Math.floor((time-from)/(until-from)*7.99)
      if(climbed===fine[i])continue
      fine[i]=climbed
      this.view?.touch(i)
    }
    for(let k=glowing.length-1-this.arena.physics.steps%16;k>=0;k-=16){
      const a=glowing[k]
      if(time<a.next)continue
      a.next=time+COOLS
      // The number of an old log may belong to a green one by now.
      if(black[a.i]&&fine[a.i]){
        fine[a.i]--
        this.view?.touch(a.i)
      }
      if(black[a.i]&&fine[a.i])continue
      glowing[k]=glowing.at(-1)
      glowing.pop()
    }
  }
  changed(i){
    this.revision++
    this.view?.refresh(i)
  }
  fell(i,dir,pace,delay,share){return this.falls.fell(i,dir?.x??0,dir?.z??0,pace,delay,share)}

  // --- from standing to lying, for forest-fall.js ------------------------------------
  // It breaks at a share of its height. Returns the number of the piece that falls.
  split(i,share,sawn){
    const {pieces:{black,fine},trees:{state}}=this,burns=state[i]===BURNS,n=this.pieces.part(i,share,sawn,this.recycle)
    if(n===i)return i
    // What falls of a burning tree is put out by the ground, and glows for a while.
    if(burns){black[n]=1;fine[n]=8}
    if(black[n]&&fine[n])this.glowing.push({i:n,next:this.arena.time+COOLS})
    this.changed(i)
    this.view?.follow(n,i)
    return n
  }
  // Nobody needs this old log any more. Not while it is on its way down.
  vanish(j){
    if(!this.poses.has(j)||this.falls.slow.some(r=>r.i===j))return false
    const o=this.trunks.of.get(j)
    if(o)this.trunks.drop(o)
    this.raise(j)
    this.view?.hide(j)
    return true
  }
  // It stands no more. `seen` when it is still drawn with the others.
  lose(i,seen=false){
    this.trees.state[i]=DOWN
    if(this.pieces.piece[i]===STAYS)this.torn.add(i)
    this.revision++
    if(!seen)this.view?.hide(i)
  }
  // It lies here now.
  place(i,pose){
    this.poses.set(i,pose)
    this.trees.state[i]=DOWN
    this.trunks.lay(i)
    this.revision++
    this.view?.show(i)
    this.view?.move(i)
  }
  // Somebody moves a tree that was lying.
  raise(i){
    this.trunks.lift(i)
    this.poses.delete(i)
  }

  // --- the system -------------------------------------------------------------------
  step(dt){
    this.trunks.step()
    if(this.falls.busy)this.falls.step(dt)
    if(this.burning.length||this.glowing.length)this.smoulder()
    watch(this,dt)
  }
  event(kind,p,size,dir,obj){hear(this,kind,p,size,dir,obj)}
  sectors(){
    this.view=new ForestView(this,this.view)
    return this.view.sectors
  }
  draw(scene,view,castShadows){
    if(!this.view)return
    for(const r of this.falls.slow)this.view.move(r.i)
    this.view.update(scene.eye,view?.quality==='low'?0:view?.quality==='medium'?1:2,castShadows)
  }
  dispose(){
    this.view=null
    this.poses.clear()
    this.burning.length=this.glowing.length=0
    this.falls.dispose()
    this.trunks.dispose()
  }
}
// A bullet or a pellet hits a trunk, called on its owner. True when that was the last
// one that it takes: a thin birch falls sooner than an old beech.
const nicked=forest=>function(share){
  this.kerf=(this.kerf??0)+share*(THICK/(this.s.x*.5))**2
  this.shot=true
  this.seen=forest.arena.time
  return this.active||this.kerf>=1
}
export function createForest(arena,player){
  return arena.city.expanded?new Forest(arena,player):null
}
