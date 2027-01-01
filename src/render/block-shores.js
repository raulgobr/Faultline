import {CENTRAL,NORTH,LANDS,DAMS} from '../game/world.js'
import {MAP} from './block-frame.js'

export {MAP}
const texels=(left,top,right,bottom)=>({x0:left-MAP.left,z0:top-MAP.top,x1:right-MAP.left,z1:bottom-MAP.top})
// The island and Northbank with the water around them. This much is there in the
// first picture. The other shores follow behind it.
export const HOME=texels(-256,-768,256,256)
// Water around a shore that belongs to it: jetties and slips.
const QUAY=32,BESIDE_DAM=4
const around=({left,top,right,bottom},margin)=>
  texels(Math.floor(left-margin),Math.floor(top-margin),Math.ceil(right+margin),Math.ceil(bottom+margin))
const shores=LANDS.filter(land=>land!==CENTRAL&&land!==NORTH).map(land=>{
  const dam=DAMS.includes(land)
  return {land,dam,exact:around(land,0),rect:around(land,dam?BESIDE_DAM:QUAY)}
})

const holds=({x0,z0,x1,z1},x,z)=>x>=x0&&x<x1&&z>=z0&&z<z1

// Deals out the city: what lies on the island goes to the first region, the rest
// to the shore below it. Shores without a district stay open water.
export class Regions{
  constructor(city){
    const region=(rect,exact,lands)=>({rect,exact,lands,parts:[],trees:[],towers:[],entries:null})
    const built=new Set((city.areas??[]).map(a=>a.land))
    this.home=region(HOME,HOME,[CENTRAL,NORTH])
    this.away=shores.filter(s=>built.has(s.land)||s.dam&&built.size).map(s=>region(s.rect,s.exact,[s.land]))
    this.last=null
  }
  // x and z in texels, for something that reaches hx and hz around its middle.
  // Pieces of land touch each other: the one below it comes before a quay.
  at(x,z,hx=0,hz=0){
    const {x0,z0,x1,z1}=HOME
    if(x+hx>x0&&x-hx<x1&&z+hz>z0&&z-hz<z1)return this.home
    if(this.last&&holds(this.last.exact,x,z))return this.last
    return this.last=this.away.find(r=>holds(r.exact,x,z))??this.away.find(r=>holds(r.rect,x,z))??null
  }
  // A dam is there once its road is.
  get rising(){return this.away.filter(r=>r.parts.length)}
  get all(){return [this.home,...this.rising]}
}
