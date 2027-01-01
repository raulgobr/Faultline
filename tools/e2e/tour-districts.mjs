// The eight districts around the city, one chapter each and all in one city. The
// button of the map leads there. Then: who is about, can one walk, and what does
// the landmark look like from the ground.
import {PITCH} from '../../src/game/common.js'
import {AREAS} from '../../src/game/world.js'
import {heading} from './pilot.mjs'
import {outlook} from './tour-spots.mjs'

// Name on the display, and the landmark among the structures, houses and places.
const list={
  fort:['Fort Calder','radio mast'],
  docks:['Ironside Docks','crane 2'],
  refinery:['Cinder Point','cat cracker|north chimney'],
  power:['Dynamo Flats','cooling tower'],
  oldtown:['Lantern Quarter','lantern tower'],
  pier:['Brightwater Pier','wheel'],
  airport:['Breakwater Field','control tower'],
  hills:['Fernhill','water tower|television|church']
}
const REACH=120,WIDE=420,WALK=15 // metres

const landmark=([area,words])=>{
  const tall=__tour.structures(area,words).sort((a,b)=>b.high-a.high)[0]
  if(tall)return tall
  const {city}=__tour.run().arena,fits=new RegExp(words,'i')
  const b=city.towers.find(b=>b.area===area&&fits.test(b.name??''))
  if(b)return {name:b.name,p:[b.x,b.base,b.z],high:b.top-b.base,wide:Math.max(b.w,b.d)/2}
  const place=city.places.find(p=>p.area===area&&fits.test(p.name))
  return place?{name:place.name,p:[place.x,0,place.z],high:12,wide:8}:null
}
// The way that is free for some metres and closest to where the player looks.
const freeWay=metres=>{
  const {eye:{x,y,z},yaw}=__tour.run().player
  for(let i=0;i<24;i++){
    const a=yaw+(i%2?1:-1)*Math.ceil(i/2)*Math.PI/12,dx=-Math.sin(a),dz=-Math.cos(a),far=metres+3
    const free=[-1.25,-.6,.05].every(h=>!__tour.look([x,y+h,z],[x+dx*far,y+h,z+dz*far]))
    if(free&&!__tour.overWater(x+dx*far,z+dz*far))return [x+dx*metres,0,z+dz*metres]
  }
  return null
}
async function bustle(stage,reach){
  await stage.ask(reach=>__tour.mark(reach),reach)
  await stage.wait(1.5)
  return stage.ask(()=>__tour.moved())
}
async function walkAbout(stage){
  const {hands}=stage,from=(await stage.state()).eye
  let step=null
  for(let round=0;round<2&&!step?.arrived;round++){
    const goal=await stage.ask(freeWay,round?WALK-5:WALK)
    if(!goal)return stage.check(false,'a free way of '+WALK+' m','shut in at '+from.map(Math.round))
    step=await hands.walkTo(goal,{near:1.2,seconds:9})
  }
  const {eye}=await stage.state()
  stage.check(step.arrived,'walked '+WALK+' m','stuck after '+stage.distance(from,eye)+' m at '+eye.map(v=>v.toFixed(1)))
}
async function visit(stage,id){
  const {hands}=stage,[name,words]=list[id]
  // The display tells a change of district, so it has to know the one before.
  await stage.until(s=>s.time>2.5,4,'')
  const {eye,flying}=await hands.jumpToDistrict(id),at=eye.map(Math.round)
  const told=await stage.until(news=>news.some(n=>n.kind==='place'&&n.text.toLowerCase().includes(name.toLowerCase())),8,'',()=>__tour.news())
  stage.check(!flying&&eye[1]<4,'on the ground at '+at,'at '+at+(flying?', flying':''))
  stage.check(told,'the display says '+name)
  await stage.shoot('arrival')
  await stage.wait(4.5)
  const life=await bustle(stage,REACH)
  stage.check(life.driving>0,life.driving+' of '+life.cars+' cars drive','none of '+life.cars+' cars within '+REACH+' m, '+
    (life.driving?'':(await bustle(stage,WIDE)).driving)+' within '+WIDE+' m')
  stage.check(life.walking>0,life.walking+' of '+life.people+' people walk','none of '+life.people+' within '+REACH+' m')
  await walkAbout(stage)
  await seeLandmark(stage,[id,words])
}
async function seeLandmark(stage,what){
  const {hands}=stage,mark=await stage.ask(landmark,what)
  if(!stage.check(mark,'a landmark','nothing is called '+what[1]))return
  const {left,right,top,bottom}=AREAS.find(({id})=>id===what[0])
  const spot=await stage.ask(outlook,{...mark,within:[left,right,top,bottom].map(n=>n*PITCH)})
  if(!stage.check(spot,'a view of '+mark.name,'hidden from every side'))return
  const {eye}=await hands.jumpTo(...spot.at)
  const {yaw,pitch}=heading({x:eye[0],y:eye[1],z:eye[2]},[mark.p[0],mark.p[1]+mark.high*.5,mark.p[2]])
  await hands.face(yaw,Math.min(.45,pitch),150)
  await stage.wait(1)
  await stage.shoot('landmark')
  stage.note(mark.name+' from '+Math.round(spot.r)+' m')
}
export const districts=Object.fromEntries(Object.keys(list).map(id=>[id,stage=>visit(stage,id)]))
