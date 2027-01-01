import {PITCH} from './common.js'
import {NATURE,flatAt,groundAt} from './world.js'

// How high the ground is where a bird puts its feet. The solver knows a flat city,
// but pavements, lawns and squares are slabs of their own height, so those that are
// drawn are looked up here. Only what is broad and low counts as ground.
const ROAD=.021,LOW=-.05,HIGH=.62,BROAD=2
const {abs,floor,max}=Math
const key=(i,j)=>(i+512)*4096+j+2048

export class Floors{
  constructor(arena){
    this.arena=arena
    this.cells=new Map()
    for(const {p,s,q,shape} of arena.city.fixed??[]){
      const top=p.y+s.y*.5
      if(top<LOW||top>HIGH||s.x<BROAD||s.z<BROAD||shape&&shape!=='box'||abs(q.x)>.01||abs(q.z)>.01)continue
      const across=abs(q.y)>.35&&abs(q.y)<.94,w=(across?s.z:s.x)*.5,d=(across?s.x:s.z)*.5
      const slab=[p.x-w,p.x+w,p.z-d,p.z+d,top]
      for(let i=floor(slab[0]/PITCH);i<=floor(slab[1]/PITCH);i++)for(let j=floor(slab[2]/PITCH);j<=floor(slab[3]/PITCH);j++){
        const k=key(i,j),list=this.cells.get(k)
        list?list.push(slab):this.cells.set(k,[slab])
      }
    }
  }
  at(x,z){
    // Where something blew a hole the slab is gone.
    const hole=this.arena.craters?.heightAt(x,z)
    if(hole!=null)return hole
    if(z<NATURE.bottom&&!flatAt(x,z))return groundAt(x,z)
    const list=this.cells.get(key(floor(x/PITCH),floor(z/PITCH)))
    let top=ROAD
    if(list)for(let n=0;n<list.length;n++){
      const a=list[n]
      if(x>a[0]&&x<a[1]&&z>a[2]&&z<a[3])top=max(top,a[4])
    }
    return top
  }
}
