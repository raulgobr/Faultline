// The flood wave: the sea draws back, the front in the streets, standing water
// and what stays behind. The clock is steered by the front, not by seconds.
const begin=(from,at)=>`(async()=>{
  const {createSystems}=await import('/src/game/systems.js'),{arena,player}=run
  createSystems(arena,player)
  player.arrival=0
  player.eye.set(${at})
  run.flood=arena.flood
  arena.viewer=player.eye
  arena.flood.start({from:'${from}'})
  // Until the front is so many seconds past a place.
  run.until=(x,z,late=0)=>{while(run.flood.active&&run.flood.time<run.flood.field.arrival(x,z)+late)lab.tick(1);return +run.flood.time.toFixed(2)}
  run.at=t=>{while(run.flood.active&&run.flood.time<t)lab.tick(1);return +run.flood.time.toFixed(2)}
  return run.flood.from
})()`
const until=(x,z,late=0)=>({eval:`run.until(${x},${z},${late})`})
const view=(name,eye,target,fov=66)=>({shot:name,eye,target,fov})
const street=[[-2.5,2.2,-14],[1,4.5,60]],roof=[[-1,31,-26],[1,1,48]],high=[[70,95,-120],[0,0,120]],quay=[[-30,9,205],[10,-3,300]]
export const flood=[
  {eval:begin('south','0,40,-60')},
  {eval:'run.at(9.5)'},view('quay',...quay,64),
  until(0,300),view('coming',...quay,64),view('coming-high',...high,60),
  until(0,48),view('street',...street,70),view('roof',...roof,62),
  until(0,4),view('street-near',...street,70),
  until(0,-60),view('behind',[-3,9,-14],[2,2,60],70),view('high',...high,60),
  until(0,0,24),view('standing',...street,70),view('standing-roof',...roof,62),view('standing-harbor',[40,9,238],[-60,-3,520],60),
  {eval:'run.at(run.flood.ebb+17)'},view('draining',...street,70),
  {eval:'run.at(run.flood.ebb+60)'},view('after',...street,70),view('after-harbor',[40,9,238],[-60,-3,520],60)
]
// What it does to cars, people and houses, seen by somebody over the crossing.
export const floodforce=[
  {eval:begin('south','0,14,-20')},
  until(0,34),view('front',[-3,5,-16],[1,4,60],70),
  until(0,-20,.6),view('hit',[-5,13,-40],[3,3,40],70),
  until(0,0,7),view('swept',[-5,11,30],[1,1,-50],66),
  until(0,0,22),view('adrift',[-5,8,-30],[2,.5,-100],66),
  {eval:'run.at(run.flood.ebb+45)'},view('stranded',[-5,8,-30],[2,.5,-100],66),view('mud',[-4,2.2,10],[3,0,40],66)
]
// The two moments that decide the look, for quick changes of the shader.
export const floodlook=[
  {eval:begin('south','0,40,-60')},
  until(0,40),view('street',...street,70),view('roof',...roof,62),
  until(0,0,24),view('standing',...street,70)
]
