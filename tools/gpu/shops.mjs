import {readFileSync} from 'node:fs'
import {district} from '../../src/game/district.js'
import {frontsOf} from '../../src/game/close-bays.js'
import {gatesOf} from '../../src/game/openings.js'
import '../../src/game/close-facades.js'
import {offerCloseUps} from '../../src/game/close-ups.js'
import {shopAt} from '../../src/game/shop-bays.js'
import {shapesOf} from './model.mjs'

// One shop of every kind from the pavement in front of it, the nearest to the
// middle of the city, then a corner and a row of them. Looking for them takes a
// second, so only a run that asks for these pictures does it.
const wanted=process.argv.some(a=>a.startsWith('shops')||a.includes(',shops'))
// A bay is a close-up only when its models are there.
if(wanted)offerCloseUps(shapesOf(new Uint8Array(readFileSync(new URL('../../src/assets/models/shops.bin',import.meta.url)))).keys())
const bays=!wanted?[]:district().towers.flatMap(b=>b.rows[0].tiles.filter(t=>t.wall).flatMap(t=>frontsOf(b,b.rows[0],t)))
  .filter(f=>f.parts?.some(a=>/^shopFront/.test(a.shape))).map(({site,parts})=>({site,parts,far:Math.hypot(site.p.x-3,site.p.z-60)}))
  .sort((a,b)=>a.far-b.far)
const from=({p,normal:[x,z]},right,up,out)=>[p.x+x*out+z*right,up,p.z+z*out-x*right].map(v=>Math.round(v*100)/100)
const look=(shot,{site},[right,up,out],[tr,tu]=[.3,1.75],fov=62)=>({shot,eye:from(site,right,up,out),target:from(site,tr,tu,0),fov})
const kind=n=>bays.find(f=>shopAt(f.site.pane).picture===n&&!f.site.first&&!f.site.last)
const views=()=>{
  const end=bays.find(f=>f.site.last),row=kind(6)
  return [{tick:20},
  ...[0,1,2,3,4,5,6,7,8].map(n=>look('shop-'+n,kind(n),[1.5,1.7,3.9])),
  look('shop-close',kind(8),[-.6,1.6,1.7],[-.9,1.3]),
  look('shop-corner',end,[4.6,1.8,4.4],[1.2,1.9]),
  look('shop-row',row,[-7,1.75,5.5],[2.5,2.1])
  ]
}
export const shops=wanted?views():[]
// A house that opens because somebody stands in it: from its ground floor and
// from the pavement the real rooms have to take the place of those of the shops.
const inside=({site:stand})=>{
  const [nx,nz]=stand.normal
  return [{tick:20},
  {eval:`(()=>{const {arena,player}=run;player.arrival=0;arena.trafficGrid.player=player;player.flying=false;
    player.eye.set(${stand.p.x-nx*3.2},${stand.b.base+1.66},${stand.p.z-nz*3.2});return 1})()`},{tick:60},
  {eval:'(()=>{for(const s of run.arena.indoors.storeys)s.shown=1;return 1})()'},
  {shot:'shop-inside',eye:from(stand,-.8,1.8,-3.2),target:from(stand,.4,1.6,0),fov:70},
  {shot:'shop-through',eye:from(stand,.9,1.7,3),target:from(stand,.4,1.6,0),fov:62}
  ]
}
export const shopsinside=wanted?inside(kind(7)):[]
// The street door of a house with shops, before the house opens (12 metres from
// the door, see indoors.js) and after: nothing should jump between the two.
const doorstep=()=>{
  const {b,door:{p,dir}}=district().towers.filter(b=>b.residential).flatMap(b=>[...gatesOf(b).values()].map(({door})=>({b,door})))
    .sort((a,c)=>Math.hypot(a.door.p.x-3,a.door.p.z-60)-Math.hypot(c.door.p.x-3,c.door.p.z-60))[0]
  const eye=(out,aside=2.2)=>[p.x+dir.x*out+dir.z*aside,b.base+1.7,p.z+dir.z*out-dir.x*aside].map(v=>Math.round(v*100)/100)
  const stand=out=>[{eval:`(()=>{const {arena,player}=run;player.arrival=0;arena.trafficGrid.player=player;player.flying=false;player.eye.set(${eye(out)});return 1})()`},{tick:60},
    {eval:'(()=>{for(const s of run.arena.indoors.storeys)s.shown=1;return run.arena.indoors.open.length})()'},
    {shot:'door-'+out,eye:eye(out),target:[p.x,b.base+1.5,p.z],fov:34}]
  return [{tick:20},...stand(14),...stand(10)]
}
export const shopsdoor=wanted?doorstep():[]
