import {Mesh,painted} from './tank-solid.mjs'

// Collects meshes by finish. All corners get their height above the road at the
// end, by which materials/armour.js throws dust and mud on every finish.
export class Pile{
  constructor(){this.lists=new Map()}
  add(finish,...meshes){
    if(!this.lists.has(finish))this.lists.set(finish,new Mesh())
    this.lists.get(finish).add(...meshes)
    return this
  }
  join(other,move=m=>m){
    for(const [f,m] of other.lists)this.add(f,move(m))
    return this
  }
  get parts(){return [...this.lists].filter(([,m])=>m.v.length).map(([f,m])=>[f,painted(m)])}
  get triangles(){return this.parts.reduce((n,[,m])=>n+m.triangles,0)}
}
