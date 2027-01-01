import {LAST_ACT,lineOf} from './game/districts-list.js'
import {lamp,stateColor,van} from './map-marks.js'
import {inView} from './map-view.js'

// What the map tells about the districts, see game/districts.js: the ground of each in the
// color of its state, the list beside the map with their lamps, and some words about the one
// under the marker. Small cities have none, and then the list holds only names.
export const WORKS='works',CUT='cut',DOWN='down'
export const stateOf=d=>d.down?DOWN:d.lines.some(l=>l.state!=='on')?CUT:WORKS
export const tintOfState={works:stateColor.Open,cut:stateColor.Damaged,down:'#93a3ad'}
const ground={works:'#67dbc61c',cut:'#f5ad5540',down:'#05080db8'}

// Lines from the lower left to the upper right, that stay on the ground while the map moves.
const STRIPE=9            // pixels from one to the next
function hatch(c,x0,z0,x1,z1,k){
  const step=STRIPE*k
  c.save()
  c.beginPath();c.rect(x0,z0,x1-x0,z1-z0);c.clip()
  c.beginPath()
  for(let s=Math.ceil((x0+z0)/step)*step;s<x1+z1;s+=step){c.moveTo(s-z0,z0);c.lineTo(s-z1,z1)}
  c.lineWidth=1.5*k;c.strokeStyle='#a9bcc95c';c.stroke()
  c.restore()
}
// `k` metres are one pixel. A wide map is tinted and a close one only has a frame, so that
// the streets keep their colors. A fallen district is dark and hatched on both, and that
// is all of it that the radar shows.
export function drawDistricts(c,arena,view,k,{wide=false,radar=false}={}){
  const {x,z,r}=view
  for(const d of arena.districts?.list??[]){
    if(radar&&!d.down)continue
    const {left,right,top,bottom}=d.box
    const x0=Math.max(left,x-r),x1=Math.min(right,x+r),z0=Math.max(top,z-r),z1=Math.min(bottom,z+r)
    if(x0>=x1||z0>=z1)continue
    const state=stateOf(d)
    if(wide||state===DOWN){
      c.fillStyle=ground[state]
      c.fillRect(x0,z0,x1-x0,z1-z0)
    }
    if(state===DOWN)hatch(c,x0,z0,x1,z1,k)
    if(radar)continue
    c.lineWidth=(wide?1.3:2)*k;c.strokeStyle=tintOfState[state]
    c.strokeRect(left,top,right-left,bottom-top)
  }
}
// From far away a van would cover the name of a district or lie under it, so it waits at the
// edge of the plate. All of it in pixels, the plates as {x,y,w,h}.
function aside(plates,x,y,r){
  const on=(m,u,v)=>Math.abs(m.x-u)<m.w*.5+r&&Math.abs(m.y-v)<m.h*.5+r,plate=plates.find(m=>on(m,x,y))
  if(!plate)return [x,y]
  const u=plate.w*.5+r,v=plate.h*.5+r,far=([a,b])=>Math.abs(a-x)+Math.abs(b-y)
  const edges=[[x,plate.y-v],[x,plate.y+v],[plate.x-u,y],[plate.x+u,y]].filter(([a,b])=>!plates.some(m=>on(m,a,b)))
  return edges.sort((a,b)=>far(a)-far(b))[0]??[x,y]
}
const VAN=9.5             // pixels, half of one van
// `names` are the plates on a map of so many pixels.
export function drawVans(c,arena,view,k,names=[],size=1){
  const scale=2*view.r/size,left=view.x-view.r,top=view.z-view.r
  for(const {p,line} of arena.repairs?.vans??[]){
    if(!p||!inView(view,p.x,p.z,12*k))continue
    const [x,y]=aside(names,(p.x-left)/scale,(p.z-top)/scale,VAN)
    van(c,line,left+x*scale,top+y*scale,VAN*k)
  }
}

const NUMBERS=['no','one','two','three','four','five']
export function adviceFor(districts,d){
  if(d.down)return 'It is down. Nobody looks for you here.'
  const n=districts.left(d),cut=d.lines.some(l=>l.state!=='on')
  return `Cut ${NUMBERS[n]}${cut?' more':''} ${n>1?'lines':'line'} and it falls. Hit ${d.weak}.`
}

const $=id=>document.getElementById(id)
const write=(node,text)=>{if(node.textContent!==text)node.textContent=text}
const BULB=44             // pixels of one lamp on its canvas
const states={on:'works',cut:'cut',dead:'dead'}
function light(canvas,lines){
  canvas.width=BULB*Math.max(1,lines.length)
  canvas.height=BULB
  const c=canvas.getContext('2d')
  lines.forEach((line,i)=>lamp(c,line,(i+.5)*BULB,BULB/2,BULB/2-2))
}
const inWords=({name,lines},state)=>name+': '+(state===DOWN?'down':
  state===WORKS?'works':lines.filter(l=>l.state!=='on').map(l=>lineOf(l.id).name+' '+states[l.state]).join(', '))

// The rows are the buttons of the page. Each shows its lamps, or the word that says it all.
export class DistrictList{
  constructor(root){
    this.rows=[...root.querySelectorAll('[data-map-region]')].map(button=>{
      const word=document.createElement('b'),lamps=document.createElement('canvas')
      word.hidden=lamps.hidden=true
      button.append(word,lamps)
      return {button,word,lamps,id:button.dataset.mapRegion}
    })
    this.seen=this.told=null
  }
  // Written anew only when a line or a district has changed.
  refresh({districts,score}){
    const seen=districts?districts.revision+' '+score?.mode:''
    if(this.districts===districts&&this.seen===seen)return
    this.districts=districts
    this.seen=seen
    for(const row of this.rows){
      const d=districts?.of(row.id),state=d?stateOf(d):''
      row.button.dataset.state=state
      row.word.hidden=state!==DOWN
      row.word.textContent=state===DOWN?'Down':''
      row.lamps.hidden=!d||d.down
      if(!d)continue
      row.button.setAttribute('aria-label',inWords(d,state))
      if(!d.down)light(row.lamps,d.lines)
    }
    const {down=0,list=[]}=districts??{}
    write($('map-count'),districts?`${down} of ${list.length} down`+(score?.mode==='free'&&down<LAST_ACT?`. Goliath comes at ${LAST_ACT}`:''):'')
  }
  // The district under the marker: its lamps with their names, and how to bring it down.
  tell(arena,x,z){
    const {districts}=arena,d=districts?.at(x,z),told=d?d.id+districts.revision:''
    if(this.about===d&&this.told===told)return
    this.about=d
    this.told=told
    const box=$('map-lines'),text=$('map-advice')
    box.hidden=!d||d.down
    text.hidden=!d
    if(!d)return
    write(text,adviceFor(districts,d))
    box.replaceChildren(...d.lines.map(line=>{
      const node=document.createElement('span'),canvas=document.createElement('canvas'),word=document.createElement('b')
      node.dataset.state=line.state
      word.textContent=line.state==='on'?'':states[line.state]
      light(canvas,[line])
      node.append(canvas,lineOf(line.id).name+' ',word)
      return node
    }))
  }
  release(){this.districts=this.about=this.seen=this.told=null}
}
