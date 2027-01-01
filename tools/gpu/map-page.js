// The real map and radar over the real city, without the picture of the game.
// Loaded by map.mjs in a headless Chrome.
import '/src/style.css'
import '/src/map.css'
import {CityMap} from '/src/map.js'
import {reliefMap,Relief} from '/src/map-relief.js'
import {Arena} from '/src/game/arena.js'
import {Physics} from '/src/game/physics.js'
import {Player} from '/src/game/player.js'
import {createSystems} from '/src/game/systems.js'
import {Crowd} from '/src/game/crowd.js'
import {Response} from '/src/game/response.js'

let run
const next=()=>new Promise(done=>setTimeout(done,5))
async function reset(areas){
  const page=new DOMParser().parseFromString(await (await fetch('/index.html')).text(),'text/html')
  for(const el of page.querySelectorAll('script'))el.remove()
  document.body.innerHTML=page.body.innerHTML
  await Physics.ready()
  const from=performance.now(),player=new Player(),arena=new Arena('free',()=>{},false,{areas})
  arena.crowd=new Crowd(arena)
  arena.response=new Response(arena,player)
  createSystems(arena,player)
  run={arena,player,map:new CityMap({close(){},jump(){}})}
  return Math.round(performance.now()-from)
}
// What it costs to drag the map a little and to let go, picture by picture, as in the game.
async function slide(){
  const {map,arena,player}=run,spent=[],{x,z}=map.view
  const picture=()=>{map.next=0;const t=performance.now();map.draw(arena,player);spent.push(performance.now()-t)}
  map.region='free';delete map.view.k
  for(let i=0;i<8;i++){map.view.x+=4;picture();await next()}
  Object.assign(map.view,{x,z})
  await new Promise(done=>setTimeout(done,120))
  for(let i=0;i<200;i++){picture();if(i>1&&!map.close.sheet.fresh)break;await next()}
  return spent
}
// Opens the map, on a region or on a place, and waits until all of it is painted.
async function chart({region='overview',at,r,wait=true}={}){
  const {map,arena,player}=run
  document.body.classList.add('mapping')
  document.getElementById('hud')?.setAttribute('hidden','')
  if(!map.visible)map.show(arena,player)
  if(region)map.frame(region)
  if(at){Object.assign(map.view,{x:at[0],z:at[1],r:r??200});delete map.view.k;map.region='free';map.moveTo(at[0],at[1])}
  const spent=[]
  for(let i=0;i<(wait?400:1);i++){
    const t=performance.now()
    map.draw(arena,player,true)
    spent.push(performance.now()-t)
    const sheet=map.region==='overview'?map.overview:map.close.sheet
    if(i>1&&!sheet.soiled.length&&!reliefMap().job&&!reliefMap().choose(map.frameBox,Relief.level(sheet.scale)))break
    await next()
  }
  const moved=map.region==='overview'?[]:await slide()
  return {moved:moved.length&&{pictures:moved.length,worst:+Math.max(...moved).toFixed(1)},pictures:spent.length,first:+spent[0].toFixed(1),worst:+Math.max(...spent).toFixed(1),last:+spent.at(-1).toFixed(1),zone:document.getElementById('map-zone').textContent,
    coords:document.getElementById('map-coords').textContent}
}
// The radar over a place, shown large in the corner of the page.
async function radar({eye,speed=0,yaw=0,wait=200}){
  const {map,arena,player}=run
  if(map.visible)map.hide()
  player.eye.set(...eye);player.yaw=yaw
  player.velocity.set(0,0,-speed)
  const spent=[]
  for(let i=0;i<wait;i++){const t=performance.now();map.draw(arena,player,true);spent.push(performance.now()-t);if(i%20===0)await next()}
  spent.sort((a,b)=>a-b)
  return {middle:+spent[spent.length>>1].toFixed(2),worst:+spent.at(-1).toFixed(2)}
}
// Several radars side by side in one picture.
function sheet(names){
  document.body.innerHTML='<div style="position:fixed;inset:0;background:#111;display:flex;gap:12px;flex-wrap:wrap;padding:12px;z-index:9">'+names.map((n,i)=>
    `<figure style="margin:0;color:#fff;font:14px sans-serif"><img src="${n.src}" style="width:360px;height:327px;object-fit:cover;display:block">${n.name}</figure>`).join('')+'</div>'
}
const still=()=>run.map.mini.canvas.toDataURL()
window.lab={ready:true,reset,chart,radar,sheet,still,eval:code=>new Function('run','return ('+code+')')(run)}
