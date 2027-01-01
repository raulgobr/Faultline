// The trees of the mountain forest by themselves on the open stage: all kinds in a
// row, bark and twigs at arm's length, the change from one distance to the next,
// what the fire leaves, and a wood of far ones against the sky.
import {heightAt} from '../../src/game/terrain.js'
const X=224,Z=40,GAP=9
const kinds=['spruce','pine','larch','birch','beech','dead']
const spot=i=>X+(i-2.5)*GAP
const plant=`(async()=>{
  const {treeParts,brokenParts,logParts,boughParts,trunkOf,KINDS,SPLINTERS}=await import('/src/game/forest-models.js'),{quat,rot}=await import('/src/game/common.js')
  const {arena}=run,far=o=>Math.hypot(o.p.x-${X},o.p.z-${Z})>75
  arena.objects=arena.objects.filter(o=>(!o.vehicle&&o.kind!=='tree')||far(o))
  arena.cars=arena.cars.filter(far)
  renderer.geometry.nursery.step(1e9)
  const list=[],put=(scene,parts,x,y,z,high,q)=>{
    for(const a of parts){
      const p=a.p.clone().multiplyScalar(high).applyQuaternion(q)
      p.x+=x;p.y+=y;p.z+=z
      scene.moving.add(a.shape,p,a.s.clone().multiplyScalar(high),q.clone().multiply(a.q),a.color,a.mat,a.param,a.coverage??1)
    }
  }
  const draw=(scene,t)=>{
    if(t.parts)return put(scene,t.parts,t.x,t.y,t.z,t.high??1,t.q)
    const [kind,level,state,x,z,high,variant,amount,turn]=t
    put(scene,treeParts(kind,level,state,variant,amount),x,.06,z,high,rot(0,turn??variant*1.7,0))
  }
  run.make={brokenParts,logParts,boughParts,trunkOf,SPLINTERS,rot}
  arena.grove=list
  arena.systems.push({name:'grove',draw(scene){for(const t of list)draw(scene,t)}})
  run.sets=JSON.parse(${JSON.stringify(JSON.stringify(kinds))})
  run.KINDS=KINDS
  renderer.enter(arena)
  return renderer.geometry.nursery.done
})()`
const show=code=>`(()=>{const list=run.arena.grove,kinds=run.sets,K=run.KINDS;list.length=0;${code};return list.length})()`
const row=(level,state,amount='undefined',shift=0)=>show(`kinds.forEach((k,i)=>list.push([k,${level},${state},${X}+(i-2.5)*${GAP},${Z},K[k].tall,${shift}+i,${amount}]))`)
const at=(shot,eye,target,fov=50)=>({shot,eye,target,fov})
// Where they belong: on the slope above the lake by day, in the evening, at night,
// in the rain and through the vision mask, and one that breaks in front of the eye.
const over=(x,z,up)=>[x,heightAt(x,z)+up,z],HERE=[-566,-1216]
const inside=(shot,more={})=>({shot,eye:over(...HERE,1.75),target:over(-600,-1260,3.2),fov:70,...more})
const fell=`(()=>{
  const f=run.arena.forest,t=f.trees
  let best=-1,near=1e9
  for(let i=0;i<t.count;i++){
    const d=Math.hypot(t.x[i]-(${HERE[0]-7}),t.z[i]-(${HERE[1]-9}))
    if(!t.state[i]&&t.size[i]>14&&d<near){near=d;best=i}
  }
  f.fell(best,{x:.9,z:-.25},.9,0,.1)
  return [best,near,t.size[best]]
})()`
export const conifersWood=[{tick:2},{eval:'renderer.geometry.nursery.step(1e9)'},inside('wood-day'),inside('wood-gold',{look:'gold'}),inside('wood-rain',{look:'rain'}),
  inside('wood-night',{look:'night'}),inside('wood-mask',{mask:1}),
  {eval:fell},{tick:9},inside('wood-snap'),{tick:30},inside('wood-falls'),{tick:210},inside('wood-down')]
// The same tree in its three distances side by side, before the sun and in it.
export const conifersLight=[{tick:1},{eval:plant},...kinds.slice(0,5).flatMap(kind=>[
  {eval:show(`[2,1,0].forEach((l,i)=>list.push(['${kind}',l,0,${X}+(i-1)*9.5,${Z},K['${kind}'].tall,2,0,1]))`)},
  at('light-'+kind+'-a',[X,2.2,Z-27],[X,9.6,Z],60),at('light-'+kind+'-b',[X,2.2,Z+27],[X,9.6,Z],60)]),
  // Half a second apart: the crowns have moved, the feet of the stems have not.
  {eval:row(2,0)},at('wind-0',[X+1,2.2,Z-29],[X,10.2,Z],72),{tick:30},at('wind-1',[X+1,2.2,Z-29],[X,10.2,Z],72)]
export const conifers=[{tick:1},{eval:plant},{eval:row(2,0)},
  at('conifers-row',[X+1,2.2,Z-29],[X,10.2,Z],72),
  at('conifers-spruce',[spot(0)-2.6,1.8,Z-7.4],[spot(0),4.4,Z],64),
  at('conifers-pine',[spot(1)+2.6,1.8,Z-9.4],[spot(1),9.4,Z],70),
  at('conifers-larch',[spot(2)+2.6,1.8,Z-6.4],[spot(2),4.9,Z],64),
  at('conifers-birch',[spot(3)+1.6,1.8,Z-5.4],[spot(3),4.2,Z],64),
  at('conifers-beech',[spot(4)-1.6,1.8,Z-6.4],[spot(4),3.4,Z],64),
  at('conifers-dead',[spot(5)-1.6,1.8,Z-8.4],[spot(5),6.4,Z],70),
  {eval:row(1,0)},at('conifers-row-middle',[X+1,2.2,Z-29],[X,10.2,Z],72),
  {eval:row(0,0)},at('conifers-row-far',[X+1,2.2,Z-29],[X,10.2,Z],72),
  {eval:show(`['spruce','larch','beech'].forEach((k,i)=>[2,1].forEach(l=>list.push([k,l,0,${X}+(i-1)*15+(l-1.5)*7,${Z}+30,K[k].tall,2,0])))`)},
  at('conifers-change-near',[X,2,Z-2],[X,9,Z+30],66),
  {eval:show(`kinds.slice(0,5).forEach((k,i)=>[1,0].forEach(l=>list.push([k,l,0,${X}+(i-2)*14+(l-.5)*6.4,${Z},K[k].tall,2,0])))`)},
  at('conifers-change-far',[X+4,12,Z-138],[X,9,Z],27),
  {eval:row(2,2,.35)},at('conifers-burnt',[X+1,2.2,Z-29],[X,10.2,Z],72),
  {eval:row(2,1,.45)},at('conifers-burning',[X+1,2.2,Z-29],[X,10.2,Z],72),
  {eval:show(`[['spruce',1,.5],['pine',2,.8],['birch',1,.3]].forEach(([k,s,a],i)=>list.push([k,2,s,${X}+(i-1)*3.4,${Z}+i%2*2,K[k].tall,i,a]))`)},
  at('conifers-char',[X-.4,1.8,Z-4.6],[X,3.3,Z],68),
  {eval:row(2,0,.8)},at('conifers-snow',[X+1,2.2,Z-29],[X,10.2,Z],72),
  // Broken by hand: torn low and in the crown, sawn, charred, with the pieces about.
  {eval:show(`const {brokenParts,logParts,boughParts,SPLINTERS,rot}=run.make;
    [['spruce',.055,0,0],['pine',.30,0,0],['beech',.05,1,0],['birch',.42,0,0],['spruce',.10,0,2]].forEach(([k,at,sawn,state],i)=>{
      const high=K[k].tall*(k==='beech'?1:.9),x=${X}-12+i*6,z=${Z},b=brokenParts(k,2,state,i,at,!!sawn,state?.6:0),a=b.at*high
      list.push({parts:b.stays,x,y:.06,z,high,q:rot(0,i,0)})
      const q=rot(Math.PI*.5-.07,0,.10*(i%2?-1:1)),r=${1}*.35
      list.push({parts:b.falls,x:x+1.4,y:r+.1,z:z+1.5-a,high,q})
      const l=logParts(k,state,2.1,run.make.trunkOf(k,high),i%2===0)
      list.push({parts:l,x:x+2.2,y:.3,z:z-2.4,q:rot(0,.5+i,Math.PI/2)})
      list.push({parts:boughParts(k,state,i),x:x-1.2,y:.12,z:z-2.8,high:1.6,q:rot(1.45,i*1.3,.2)})
      for(let n=0;n<4;n++)list.push({parts:boughParts(k,state,n,true),x:x-1+n*.6,y:.08,z:z-1.7-n*.3,high:.45,q:rot(1.5,n*2+i,0)})
    })`)},
  at('conifers-broken',[X-6,2.0,Z-8.2],[X-5.4,1.1,Z],66),
  at('conifers-broken-more',[X+6,2.6,Z-9.6],[X+5.4,2.0,Z],66),
  at('conifers-stump',[X-11.0,1.75,Z-2.1],[X-12,1.15,Z],58),
  at('conifers-sawn',[X+.8,1.95,Z-1.9],[X,.95,Z],58),
  {eval:show(`for(let i=0;i<200;i++){const a=(i*7919%1000)/1000,b=(i*104729%997)/997,k=kinds[[0,0,0,1,2,2,3,4][i%8]];list.push([k,0,0,${X}-70+140*a,${Z}+60+110*b,K[k].tall*(.8+.4*((i*31%17)/17)),i,0])}`)},
  at('conifers-wood',[X,3,Z-120],[X,12,Z+60],50)]
