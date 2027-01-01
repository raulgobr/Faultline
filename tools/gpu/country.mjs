import {heightAt} from '../../src/game/terrain.js'
// The open country in the north: from the island, from Fernhill, from the summit
// and at eye level. `--areas=hills` is enough for all of them. See run.mjs.
const still=(name,eye,target,fov=63,more={})=>({shot:name,eye,target,fov,...more})
// Somebody who stands there and looks at a point so many metres above the ground.
const stand=(name,[x,z],[tx,tz,up=1.5],fov=66,more)=>still(name,[x,heightAt(x,z)+1.72,z],[tx,heightAt(tx,tz)+up,tz],fov,more)
const burn=`(()=>{
  const f=arena.wildfire;if(!f)return 'no fire'
  const {left,top,wide,deep}=f.land
  for(let k=0;k<wide*deep;k++)f.cells[k]=Math.max(f.cells[k],Math.min(255,(120-Math.hypot(left+k%wide*10+600,top+Math.floor(k/wide)*10+1420))*4+128))
  f.revision++
  return 'burnt'
})()`
export const country=Object.assign([
  still('island',[0,40,0],[-20,90,-1500],60),
  still('island-tele',[0,60,-230],[-60,170,-1960],26),
  still('bay',[-330,14,-500],[-100,130,-1900],60),
  still('fernhill',[-196,1.7,-1126],[-60,200,-1955],66),
  stand('moor-road',[168,-1230],[-20,-1900,40]),
  stand('summit',[-52,-1916],[30,-760,10],72),
  stand('crown',[-40,-1940],[-90,-2062,0],72),
  stand('summit-west',[-86,-1960],[-900,-2100,60],66),
  still('air',[-700,330,-700],[-100,60,-1700],70),
  still('air-east',[900,300,-760],[300,70,-1700],70),
  stand('lake',[-560,-1250],[-380,-1500,20]),
  stand('wood',[-620,-1420],[-660,-1500,2]),
  stand('meadow',[-180,-1230],[-120,-1700,60]),
  stand('foot',[-20,-1640],[-40,-1800,60]),
  stand('scree',[-150,-1700],[-190,-1800,40]),
  stand('ridge',[-560,-1880],[-200,-1960,20]),
  stand('field',[690,-650],[700,-800,0]),
  stand('coast',[-900,-618],[-1200,-700,10]),
  stand('edge',[-1470,-1700],[-2200,-1900,60]),
  still('bay-gold',[-330,14,-500],[-100,130,-1900],60,{look:'gold'}),
  still('bay-storm',[-330,14,-500],[-100,130,-1900],60,{look:'storm'}),
  still('bay-night',[-330,14,-500],[-100,130,-1900],60,{look:'night'}),
  // What a fire leaves, without the hours that it takes.
  {eval:burn},stand('burnt',[-505,-1290],[-600,-1420,6]),still('burnt-air',[-380,150,-1180],[-600,30,-1430],60)
],{areas:['hills']})
