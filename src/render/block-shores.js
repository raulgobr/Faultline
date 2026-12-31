import {CENTRAL,NORTH,WEST,EAST,SOUTH,HILLS,DAMS} from '../game/world.js'

// The frame of the block map in metres, one texel each. All shores fit, so the
// map never moves with the player.
export const MAP={left:-832,top:-1216,width:1664,depth:2048,levels:8}
const texels=(left,top,right,bottom)=>({x0:Math.max(0,left-MAP.left),z0:Math.max(0,top-MAP.top),
  x1:Math.min(MAP.width,right-MAP.left),z1:Math.min(MAP.depth,bottom-MAP.top)})
// The island and Northbank with the water around them. This much is there in the
// first picture. The other shores follow behind it.
export const HOME=texels(-256,-768,256,256)
// Water around a shore that belongs to it: jetties and slips.
const QUAY=32,BESIDE_DAM=4
const around=({left,top,right,bottom},margin)=>
  texels(Math.floor(left-margin),Math.floor(top-margin),Math.ceil(right+margin),Math.ceil(bottom+margin))
const shores=[...[WEST,EAST,SOUTH,HILLS].map(land=>[land,QUAY]),...DAMS.map(land=>[land,BESIDE_DAM])]
  .map(([land,margin])=>({land,dam:DAMS.includes(land),rect:around(land,margin)}))

export const meets=(a,b)=>a.x0<b.x1&&a.x1>b.x0&&a.z0<b.z1&&a.z1>b.z0
const holds=({x0,z0,x1,z1},x,z)=>x>=x0&&x<x1&&z>=z0&&z<z1

// Deals out the city: what lies on the island goes to the first region, the rest
// to the shore below it. Shores without a district stay open water.
export class Regions{
  constructor(city){
    const region=(rect,lands)=>({rect,lands,parts:[],trees:[],towers:[]})
    const built=new Set((city.areas??[]).map(a=>a.land))
    this.home=region(HOME,[CENTRAL,NORTH])
    this.away=shores.filter(s=>built.has(s.land)||s.dam&&built.size).map(s=>region(s.rect,[s.land]))
  }
  // x and z in texels, for something that reaches hx and hz around its middle.
  at(x,z,hx=0,hz=0){
    const {x0,z0,x1,z1}=HOME
    if(x+hx>x0&&x-hx<x1&&z+hz>z0&&z-hz<z1)return this.home
    for(const r of this.away)if(holds(r.rect,x,z))return r
    return null
  }
  // A dam is there once its road is.
  get rising(){return this.away.filter(r=>r.parts.length)}
}
