import {PITCH,clamp,vec} from './game/common.js'
import {CENTRAL,LANDS,landAt} from './game/world.js'
import {clearAerial,destination,quarters} from './game/navigation.js'
import {SIGHTS} from './game/country-places.js'
import {heartsOf} from './map-hearts.js'

// What the map can take the player to: buildings and parks with a name, petrol
// stations, the places that the districts have registered, stations of the
// railway, and vehicles that wait for a driver.

// Words that tell the player nothing beyond the name.
const VAGUE=new Set(['place','landmark','crowd','strip','queue','seat','works','henyard'])

function landmarks(city){
  const list=[...city.landmarks??[],{x:28,z:84,name:'Fountain Plaza',kind:'civic',approach:9}]
  for(const p of city.parks??[])if(landAt(p.x,p.z)===CENTRAL){
    const name=p.z>100?'South Quay Park':p.z<0?'Quay Gardens':'East Promenade'
    list.push({...p,name,kind:'park'})
  }
  return list
}
const petrol=arena=>(arena.petrol??[]).map(s=>({kind:'petrol',name:s.name,x:s.p.x,z:s.p.z,station:s}))
// Some names are written like the signs they stand on. The district itself stands in
// the list beside the map.
const spoken=name=>/[a-z]/.test(name)?name:name.toLowerCase().replace(/(^|[\s-])[a-z]/g,c=>c.toUpperCase())
const isDistrict=({kind,name,area})=>kind==='district'||VAGUE.has(kind)&&quarters.some(q=>q.id===area&&q.name===spoken(name))
const registered=city=>(city.places??[]).filter(p=>!isDistrict(p)).map(p=>({...p,name:spoken(p.name)}))
// The railway knows its stations by their way along the loop.
const stops=({train})=>(train?.stations??[]).map(s=>{
  const p=s.p??(s.x==null?train.at?.(s.s)?.p??train.at?.(s.s):s)
  return p&&{kind:'stop',name:spoken(s.name??'Station'),x:p.x,z:p.z}
}).filter(Boolean)
const SAME=30                    // metres between two names for one lookout
export function fixedPlaces(arena){
  // A heart of the hunt takes the place of the sign with its name.
  const hearts=heartsOf(arena),signs=registered(arena.city).filter(a=>!hearts.some(h=>h.name===a.name))
  const list=[...hearts,...landmarks(arena.city),...petrol(arena),...signs,...stops(arena)]
  // What a builder has put up at the dam or on a lookout has the better place.
  const known=new Set(list.map(a=>a.name.toLowerCase()))
  const built=a=>known.has(a.name.toLowerCase())||a.kind==='lookout'&&list.some(b=>Math.hypot(b.x-a.x,b.z-a.z)<SAME)
  // Nobody lands on a runway with a wreck or a crater in it.
  const state=a=>a.runway?{...a,blocked:()=>!!arena.airfield?.runwayClear?.(a.runway)}:a
  return arena.city.areas?.length?[...list,...SIGHTS.filter(a=>!built(a)).map(state)]:list
}

// Everything that waits for a driver moves about, so its place does too.
export const usable=({obj})=>!obj||!obj.wrecked&&!obj.submerged&&!(obj.hp<=0)
const marks=new WeakMap()
function vehicle(a){
  if(!marks.has(a))marks.set(a,{kind:'ride',name:a.name,ride:a,get x(){return a.p.x},get z(){return a.p.z}})
  return marks.get(a)
}
export const vehicles=arena=>(arena.garage??[]).filter(a=>a.p&&usable(a)).map(vehicle)

// Where one stands on the quay in front of a ship that is moored there.
const MOORED=14,CURB=1.6
function quayside(x,z){
  if(landAt(x,z))return {x,z}
  let best=null,least=MOORED
  for(const l of LANDS){
    const u=clamp(x,l.left+CURB,l.right-CURB),v=clamp(z,l.top+CURB,l.bottom-CURB),d=Math.hypot(u-x,v-z)
    if(d<least){least=d;best={x:u,z:v}}
  }
  return best
}
// Where the button of a district sets the marker down: the crossing of two of
// its streets that is closest to its middle.
const doorsteps=new Map([['north',{x:56,z:-485}],['central',{x:0,z:95}],['airfield',{x:0,z:1204}],
  ['concourse',{x:610,z:616}],['cargo',{x:-520,z:616}]])
export function doorstep(id){
  if(doorsteps.has(id))return doorsteps.get(id)
  const {area}=quarters.find(q=>q.id===id),x=(area.left+area.right)*.5,z=(area.top+area.bottom)*.5
  let best={x:x*PITCH,z:z*PITCH},least=Infinity
  for(const [a,i,from,to] of area.streets)if(!a)for(const [b,j,low,high] of area.streets)
    if(b&&j>=from&&j<=to&&i>=low&&i<=high){
      const d=(i-x)**2+(j-z)**2
      if(d<least){least=d;best={x:i*PITCH,z:j*PITCH}}
    }
  doorsteps.set(id,best)
  return best
}

// An aircraft fills the whole view from right next to it. Step back by so many metres
// to its right and ahead.
const OFF={helicopter:[3.6,3.8],fighter:[4.6,6.4]}
// Next to a vehicle and turned to it, close enough to get in. A ship at the quay
// is boarded from there, one out on the water from the air above its deck.
function beside({arena,x,z,selected}){
  const {obj}=selected.ride,off=OFF[obj?.kind]
  if(off){
    const yaw=2*Math.atan2(obj.q.y,obj.q.w),sin=Math.sin(yaw),cos=Math.cos(yaw)
    x+=cos*off[0]-sin*off[1]
    z-=sin*off[0]+cos*off[1]
  }
  const ashore=quayside(x,z),target=ashore?destination(arena,ashore.x,ashore.z,'street'):destination(arena,x,z,'air',4)
  if(!target)return null
  if(!ashore)target.reason='Above the deck'
  target.yaw=Math.atan2(target.p.x-selected.x,target.p.z-selected.z)
  return target
}

// A lake is seen from its shore and a dam from its foot.
function facing(target,{x,z}){
  if(target)target.yaw=Math.atan2(target.p.x-x,target.p.z-z)
  return target
}

// Northbank's storefronts and medical entrances face south in the third
// bay. Pick the sidewalk outside that bay and turn the arriving player to
// face the doors. The live collision query can still reroute around debris.
export function arrival(chart){
  const {arena,x,z,selected,mode,height}=chart
  const b=selected?.tower
  if(selected?.ride&&mode==='street')return beside(chart)
  if(!selected||mode!=='street')return destination(arena,b?.x??x,b?.z??z,mode,height)
  if(selected.step)return facing(destination(arena,selected.step.x,selected.step.z,mode,height),selected)
  let tx=x,tz=z+(selected.approach||0),faceZ=z
  if(b?.rows.length){
    tx=b.x+(2.5-b.nx*.5)*b.dx
    faceZ=b.z+b.d*.5
    tz=faceZ+3.9
  }
  const target=destination(arena,tx,tz,mode,height)
  if(target?.mode==='street'){
    const dx=target.p.x-tx,dz=target.p.z-faceZ
    target.yaw=dx*dx+dz*dz>1?Math.atan2(dx,dz):0
    // Any clear spot in front of a heart will do. The map rather tells what it is for.
    if(selected.heart)target.adjusted=false
  }
  return target
}

// The plaza in the middle of the city, where every run begins. The same spot and the same
// view as in Player.respawn(). Null while something stands in the way.
export function plazaOf(arena){
  const p=clearAerial(arena,vec(3,66,96))
  return p&&{p,mode:'air',yaw:-.335}
}
