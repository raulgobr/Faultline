import {MAT,vec} from './common.js'
import {Batch} from './batches.js'
import {ResidentBatch} from './resident-batch.js'
import {afar,slight} from './afar.js'
import {bakedParts,isBaked} from './airliner-parts.js'
import {casterOf} from './static-sectors.js'
import {towerCasters} from './tower-parts.js'
import {heightAt} from './terrain.js'
import {LANDS,NATURE} from './world.js'

// Who throws a shadow on the map of the whole land, see render/shadows.js. It has
// texels of two metres and shows the ground that lies beyond the wide map around
// the player, so everything is in it with its large parts only: houses, halls,
// bridges, the trees of the open country and airliners at their stands. It is drawn
// once for a look, and again some seconds after something has come down.
const COVER={left:-1700,right:2300,top:-2400,bottom:2450}   // the far shores as well, not the ridges behind them
const LOW=2.5              // metres above the ground that a part has to reach
const GRID=150             // metres between two points of the mountains that the map has to hold
const PACKED=16            // things that are packed in one picture
const draft=new Batch(),revision=o=>o.revision

const inside=({x,z})=>x>COVER.left&&x<COVER.right&&z>COVER.top&&z<COVER.bottom
export const farHouse=a=>a.mat===MAT.FAR&&!a.shape.startsWith('ridge')&&inside(a.p)
// The height map knows only the open country. The streets of the city lie at 0.
const large=a=>a.mat!==MAT.FAR&&a.mat!==MAT.WATER&&!slight(a)&&a.p.y+a.s.y*.5>Math.max(0,heightAt(a.p.x,a.p.z))+LOW

// The places that have to lie in the map, whatever the sun.
export function landPoints(fixed){
  const points=[]
  for(const a of fixed)if(farHouse(a))points.push(vec(a.p.x,0,a.p.z),vec(a.p.x,a.p.y+a.s.y*.5,a.p.z))
  for(const {left,right,top,bottom} of LANDS)for(const x of [left,right])for(const z of [top,bottom])points.push(vec(x,0,z))
  for(let x=NATURE.left;x<=NATURE.right;x+=GRID)for(let z=NATURE.top;z<=NATURE.bottom;z+=GRID)points.push(vec(x,heightAt(x,z),z))
  return points
}

const tower=b=>b.rows.length?towerCasters(draft.reset(),b):null
// Storeys that stand, and how many of them have holes.
function storeys(b){
  let state=b.rows.length
  for(const row of b.rows)if(row.scar)state+=1024
  return state
}
function structure(s){
  draft.reset()
  for(const m of s.members)if(m.standing)draft.parts(afar(m.parts),s.p,s.q)
  return draft
}
function bridge({units}){
  draft.reset()
  for(const u of units)if(u.visible)for(const a of u.parts)if(!a.detail&&!slight(a))draft.add(a.shape,a.p,a.s,a.q)
  return draft
}

export class LandCasters{
  // `sectors` are the lists of static-sectors.js. What the city has there never
  // changes. Of the systems only what has `land:true` goes in, as it is now: the
  // shadow of a tree that falls later stays.
  constructor(arena,sectors=[]){
    const {fixed}=arena.city
    this.arena=arena
    this.batch=new ResidentBatch()
    this.points=landPoints(fixed)
    this.drawn=new Map()          // what stands -> the state that it is in the lists with
    this.docked=''
    this.work=null
    draft.reset().parts(fixed.filter(farHouse))
    draft.parts(afar(fixed.filter(large)))
    for(const [i,list] of sectors.entries())for(const sector of list){
      if(sector.land||!i&&sector.shadow)draft.append(sector.shadow?casterOf(sector):sector.batch)
    }
    this.batch.put(this,draft)
  }
  get busy(){return this.work!==null}
  // Packs what has changed since the last time, a few things in each picture. True
  // once all of it is in the lists and there was anything.
  update(){
    this.work??=this.survey()
    for(let i=0;i<PACKED;i++){
      const {done,value}=this.work.next()
      if(!done)continue
      this.work=null
      return value
    }
    return false
  }
  *survey(){
    const {arena,drawn}=this,{batch}=this
    let changed=this.planes(arena.airtraffic?.planes??[])
    for(const [list,stateOf,pack] of [[arena.city.towers,storeys,tower],[arena.structures?.list,revision,structure],[arena.bridges,revision,bridge]]){
      for(const owner of list??[]){
        const state=stateOf(owner)
        if(drawn.get(owner)===state)continue
        drawn.set(owner,state)
        batch.put(owner,pack(owner))
        changed=true
        yield
      }
    }
    return changed
  }
  planes(all){
    const here=all.filter(a=>a.state==='docked'&&!a.gone&&isBaked(a.type)),docked=here.map(a=>a.id).join()
    if(docked===this.docked)return false
    this.docked=docked
    draft.reset()
    for(const a of here)draft.parts(bakedParts(a.type,a.livery,a.number).far,a.p,a.q)
    this.batch.put('planes',draft)
    return true
  }
}
