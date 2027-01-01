import {clamp} from './game/common.js'
import {quarters} from './game/navigation.js'
import {views} from './map-view.js'

// Where the names of the districts stand while the whole world or a large part of
// it is in the picture. Each belongs over its district. Most districts are smaller
// than their name, so it moves aside as little as it has to, and a line leads back.
// The point it belongs to in metres, its short forms, and the side to try first.
const spots={north:[-124,-655,'Northbank',-1],central:[-10,-268,'Island',-1],fort:[-764,-600,'Calder',-1],docks:[-664,-40,'Docks',-1],refinery:[-664,336,'Cinder',-1],
  power:[664,-336,'Dynamo'],oldtown:[664,0,'Lantern'],pier:[664,336,'Pier'],airport:[0,690,'Field'],hills:[56,-996],
  concourse:[664,650,'Intl',0,'International'],cargo:[-664,650,'Cargo'],airfield:[0,1204,'Runways',0,'Runways'],meridian:[1176,0],
  // Beside the villages, where no vehicle waits and no cable car passes.
  pinewood:[-868,-1064],highmoor:[84,-1290],goldfield:[744,-1000],quarry:[868,-1690,'Greyrock']}
const banners=quarters.map(({id,name})=>{
  const [x,z,short=name,side=0,long=name]=spots[id]
  return {region:id,long:long.toUpperCase(),short:short.toUpperCase(),x,z,side}
})
// These have the least room. They take what the others leave.
const last=new Set(['docks','oldtown'])
banners.sort((a,b)=>last.has(a.region)-last.has(b.region))
// What stays free: the parade ground and the aircraft of Fort Calder, which
// everybody wants to click, in metres. Nothing stands beside them either.
const free=[{x:-1034,z:-385,w:1144,d:320}]
const GAP=2,STEP=5,REACH=30 // pixels, and steps to each side

// `items` are {x,y,w,h,side} in pixels, the most important first, `taken` are
// boxes in use. Sets `at` to the free place that is nearest to the point.
export function settle(items,taken,size=Infinity){
  const boxes=[...taken],half=size*.5
  const hold=(v,long)=>size===Infinity?v:clamp(v,Math.min(half,long*.5+GAP),Math.max(half,size-long*.5-GAP))
  for(const a of items){
    const home=a.x+a.side*a.w*.5
    let least=Infinity
    a.at={x:hold(home,a.w),y:hold(a.y,a.h)}
    for(let i=-REACH;i<=REACH;i++)for(let j=-REACH;j<=REACH;j++){
      const x=hold(home+i*STEP,a.w),y=hold(a.y+j*STEP,a.h)
      // What counts is how far the point is from the box, then how far from its middle.
      const away=Math.hypot(Math.max(0,Math.abs(x-a.x)-a.w*.5),Math.max(0,Math.abs(y-a.y)-a.h*.5))
      const cost=3*away+Math.hypot(x-home,1.4*(y-a.y))
      if(cost>=least||boxes.some(b=>Math.abs(b.x-x)<(b.w+a.w)*.5+GAP&&Math.abs(b.y-y)<(b.h+a.h)*.5+GAP))continue
      least=cost
      a.at={x,y}
    }
    boxes.push({...a.at,w:a.w,h:a.h})
  }
  return items
}

const SLIP=4                // pixels that something may move before the names make room anew
const still=(a,b,px)=>a.length===b.length&&a.every(({x,z},i)=>Math.abs(x-b[i].x)*px<SLIP&&Math.abs(z-b[i].z)*px<SLIP)
let known={key:''}
// The names for a picture of `size` pixels with `px` pixels to a metre: the point
// in metres, and how far from it the name stands in pixels. That stays the same
// while the picture is moved. `measure` gives a text its size, `spans` are boxes
// around a point in metres that nothing may cover, and `words` stand below the name of
// a district.
export function nameplates(size,px,compact,measure,spans=[],words={}){
  const key=[size,px.toFixed(5),compact,...Object.values(words)].join()
  if(known.key===key&&still(spans,known.spans,px))return known.list
  const {x:mx,z:mz,r}=views.overview,half=size*.5,u=x=>(x-mx)*px+half,v=z=>(z-mz)*px+half
  const items=banners.map(b=>{
    const text=compact?b.short:b.long
    const more=words[b.region]
    return {region:b.region,text,words:more,...measure(text,more),x:u(b.x),y:v(b.z),side:b.side,px:b.x,pz:b.z}
  })
  const taken=[...free.map(f=>({x:u(f.x),y:v(f.z),w:f.w*px+8,h:f.d*px+16})),...spans.map(f=>({x:u(f.x),y:v(f.z),w:f.w+SLIP,h:f.h+SLIP}))]
  settle(items,taken,2*r*px<=size+1?size:Infinity)
  const list=items.map(a=>({region:a.region,text:a.text,words:a.words,w:a.w,h:a.h,x:a.px,z:a.pz,dx:a.at.x-a.x,dy:a.at.y-a.y}))
  known={key,list,spans}
  return list
}
