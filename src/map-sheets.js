import {LANDS} from './game/world.js'
import {rect} from './map-marks.js'
import {SEA,damaged,paintWorld,survey} from './map-paint.js'
import {settle,sortSteel,stands} from './map-outlines.js'

// The map does not paint the city again for every picture. A sheet is a picture
// of a piece of the world that is kept. When something in it changes, only the
// rectangle around the change is painted again, clipped to that rectangle.
//   plates   one for each land, for the radar, made when the player comes near
//   overview all of the world, for the opened map
//   close    whatever the opened map looks at, as sharp as the screen
const TILE=130            // metres, the pieces in which a new sheet is painted
const PIECES=14           // in a row at most
const PAD=10              // metres of water around a plate
const CROWD=14            // more changes than this are painted as one

const joined=(a,b)=>({left:Math.min(a.left,b.left),top:Math.min(a.top,b.top),right:Math.max(a.right,b.right),bottom:Math.max(a.bottom,b.bottom)})
const apart=(a,b)=>a.left>b.right||a.right<b.left||a.top>b.bottom||a.bottom<b.top

export class Sheet{
  constructor(land=null){
    this.land=land
    this.src=document.createElement('canvas')
    this.ctx=this.src.getContext('2d')
    this.soiled=[]
    this.scale=0
  }
  // The piece of the world on it, in metres, and how many pixels each of them gets.
  cover(left,top,w,h,scale){
    const wide=Math.ceil(w*scale),high=Math.ceil(h*scale)
    if(this.src.width!==wide)this.src.width=wide
    if(this.src.height!==high)this.src.height=high
    Object.assign(this,{left,top,w,h,scale,right:left+w,bottom:top+h})
    this.renew()
  }
  // All of it has to be painted, tile by tile.
  renew(){
    const {soiled,left,top,right,bottom}=this
    soiled.length=0
    // Large pieces when a metre has few pixels. The middle comes last in the list and first on the sheet.
    const tile=Math.max(TILE,Math.max(right-left,bottom-top)/PIECES),x0=(left+right)*.5,z0=(top+bottom)*.5
    for(let x=left;x<right;x+=tile)for(let z=top;z<bottom;z+=tile)
      soiled.push({left:x,top:z,right:Math.min(right,x+tile),bottom:Math.min(bottom,z+tile)})
    const away=a=>(a.left+a.right-2*x0)**2+(a.top+a.bottom-2*z0)**2
    soiled.sort((a,b)=>away(b)-away(a))
    this.fresh=true
  }
  soil(box){
    if(apart(this,box))return
    const {soiled}=this
    // The tiles of a new sheet stay as small as they are.
    if(this.fresh){
      soiled.push(box)
      return
    }
    let one=box
    for(let i=soiled.length-1;i>=0;i--)if(!apart(soiled[i],one))one=joined(one,soiled.splice(i,1)[0])
    soiled.push(one)
    if(soiled.length>CROWD)soiled.splice(0,soiled.length,soiled.reduce(joined))
  }
  // Paints what is soiled: everything inside `view` and then, until `ends` on
  // the clock, some of the rest.
  paint(model,view=null,ends=Infinity){
    const {soiled}=this
    if(!soiled.length)return
    // Without a hurry all of it is one picture.
    if(ends===Infinity&&!view){
      this.wipe(model,soiled.reduce(joined))
      soiled.length=0
    }else for(let i=soiled.length-1;i>=0;i--){
      const box=soiled[i]
      if((!view||apart(view,box))&&performance.now()>=ends)continue
      this.wipe(model,box)
      soiled.splice(i,1)
    }
    if(!soiled.length)this.fresh=false
  }
  wipe(model,box){
    const {ctx:c,scale,left,top,land}=this,whole=box.left<=left&&box.top<=top&&box.right>=this.right&&box.bottom>=this.bottom
    c.setTransform(scale,0,0,scale,-left*scale,-top*scale)
    // Whole pixels, so that no seam shows between two pieces.
    const snap=(v,from,round)=>round((v-from)*scale)/scale+from
    const b={left:snap(box.left,left,Math.floor),right:snap(box.right,left,Math.ceil),top:snap(box.top,top,Math.floor),bottom:snap(box.bottom,top,Math.ceil)}
    c.save()
    if(!whole){
      c.beginPath()
      c.rect(b.left,b.top,b.right-b.left,b.bottom-b.top)
      c.clip()
    }
    if(land)c.clearRect(b.left,b.top,b.right-b.left,b.bottom-b.top)
    paintWorld(c,model,b,scale,land)
    c.restore()
  }
  draw(c){c.drawImage(this.src,this.left,this.top,this.w,this.h)}
}

// What the opened map looks at from close by. While that moves, the last pictures
// slide along. Once it rests, a new one is painted bit by bit on top of them, and the
// overview shows through wherever there is none.
const REST=.1             // seconds without a movement
export class Glass{
  constructor(){
    this.sheet=new Sheet()
    this.old=new Sheet()
    this.wanted={left:0,top:0,scale:0}
    this.moved=0
  }
  soil(box){for(const a of [this.sheet,this.old])if(a.scale)a.soil(box)}
  // True if the sheet lies where the map looks. `now` does not wait for a rest.
  look(left,top,side,scale,t,now){
    const {wanted,sheet}=this
    if(wanted.left!==left||wanted.top!==top||wanted.scale!==scale){
      Object.assign(wanted,{left,top,scale})
      this.moved=t
    }
    if(sheet.scale===scale&&sheet.left===left&&sheet.top===top)return true
    if(!now&&t-this.moved<REST)return false
    if(sheet.scale&&!sheet.fresh){
      this.sheet=this.old
      this.old=sheet
    }
    this.sheet.cover(left,top,side,side,scale)
    return true
  }
  draw(c,overview,box){
    const {sheet,old,wanted}=this
    if(sheet.fresh||sheet.scale!==wanted.scale||sheet.left!==wanted.left||sheet.top!==wanted.top){
      rect(c,(box.left+box.right)*.5,(box.top+box.bottom)*.5,box.right-box.left,box.bottom-box.top,SEA)
      if(overview.scale)overview.draw(c)
      if(old.scale)old.draw(c)
    }
    sheet.draw(c)
  }
}

const PLATE=2             // pixels a metre
const LARGE=4e5,WINDOW=600 // square metres from which a plate holds only a part, and metres of it
export function plateOf(land,view=null){
  const sheet=new Sheet(land)
  fit(sheet,view??{left:land.left,right:land.right,top:land.top,bottom:land.bottom})
  return sheet
}
// The runways are too large for one picture. What is kept of them follows the view.
export function fit(sheet,view){
  const {land}=sheet,left=land.left-PAD,right=land.right+PAD,top=land.top-PAD,bottom=land.bottom+PAD
  if((land.right-land.left)*(land.bottom-land.top)<LARGE)return sheet.scale||sheet.cover(left,top,right-left,bottom-top,PLATE)
  if(sheet.scale&&Math.max(left,view.left)>=sheet.left&&Math.min(right,view.right)<=sheet.right&&
    Math.max(top,view.top)>=sheet.top&&Math.min(bottom,view.bottom)<=sheet.bottom)return
  const from=(a,b,least,most)=>Math.max(least,Math.min((a+b)*.5-WINDOW*.5,most-WINDOW))
  sheet.cover(from(view.left,view.right,left,right),from(view.top,view.bottom,top,bottom),WINDOW,Math.min(WINDOW,bottom-top),PLATE)
}
// Lands within `reach` metres of a point.
export const landsNear=(x,z,reach)=>LANDS.filter(l=>x>l.left-reach&&x<l.right+reach&&z>l.top-reach&&z<l.bottom+reach)

// Finds out where the city looks different from above than a moment ago. It
// compares what it has seen last with what is there, and only when the arena
// says that something has changed.
const HASTE=.5            // seconds between two looks at falling buildings
const box=(x,z,w,d,more=0)=>({left:x-w*.5-more,right:x+w*.5+more,top:z-d*.5-more,bottom:z+d*.5+more})
// What the map remembers about a city hangs on that city. A run that is over
// lets go of its city while the map is still there, and all of this goes with it.
const memory=new WeakMap()
export class Watch{
  constructor(arena){
    this.arena=arena
    memory.set(arena.city,{model:survey(arena),towers:arena.city.towers.map(state),piles:new Map(),bowls:new Map(),steel:new Map()})
    this.due=0
    this.structures=arena.structures?.list?.length??0
    this.note()
    // What is there already is no change.
    const known=()=>{}
    this.heaps(known)
    this.basins(known)
    this.members(known)
  }
  get seen(){return memory.get(this.arena.city)}
  get model(){return this.seen.model}
  note(){
    const {arena}=this
    this.revision=arena.revision
    this.ruins=arena.ruinRevision
    this.count=arena.ruins?.length
    this.craters=arena.craters?.revision
  }
  // Craters are shown at once: a landing depends on them.
  get dug(){return this.craters!==this.arena.craters?.revision}
  // Calls `soil` with a box for each change.
  look(soil,now){
    const {arena}=this,dug=this.dug
    const changed=dug||this.revision!==arena.revision||this.ruins!==arena.ruinRevision||this.count!==arena.ruins?.length
    if(!dug&&now<this.due)return
    if(changed){
      this.note()
      this.buildings(soil)
      this.heaps(soil)
      if(dug)this.basins(soil)
    }
    this.members(soil)
    this.due=now+HASTE
  }
  buildings(soil){
    const {arena}=this,{towers}=this.seen
    for(const [i,t] of arena.city.towers.entries()){
      const now=state(t)
      if(towers[i]===now)continue
      towers[i]=now
      soil(box(t.x,t.z,t.w,t.d,3))
    }
  }
  heaps(soil){
    const {piles}=this.seen,here=new Set()
    for(const r of this.arena.ruins??[]){
      here.add(r)
      const old=piles.get(r)
      if(old&&old.revision===r.revision&&old.w===r.s.x&&old.d===r.s.z)continue
      const place=Object.assign(box(r.p.x,r.p.z,r.s.x,r.s.z,1),{revision:r.revision,w:r.s.x,d:r.s.z})
      soil(old?joined(old,place):place)
      piles.set(r,place)
    }
    if(piles.size>here.size)for(const [r,old] of piles)if(!here.has(r)){
      soil(old)
      piles.delete(r)
    }
  }
  basins(soil){
    const {bowls}=this.seen
    for(const b of this.arena.craters?.list??[]){
      const seen=bowls.get(b)
      if(seen&&seen.radius===b.radius&&seen.depth===b.depth)continue
      bowls.set(b,{radius:b.radius,depth:b.depth})
      soil(box(b.x,b.z,2*b.radius,2*b.radius,2))
    }
  }
  // Steel breaks without telling the arena, and more of it can be put up.
  members(soil){
    const list=this.arena.structures?.list,{model,steel}=this.seen
    if(!list)return
    if(list.length>this.structures)sortSteel([],list.slice(this.structures),model.plots)
    this.structures=list.length
    for(const live of list){
      const now=live.revision??live.members.reduce((up,_,n)=>up+stands(live,n),0)
      if(steel.get(live)===now)continue
      steel.set(live,now)
      const place=boundsOf(model,live)
      if(place)soil(place)
    }
  }
  // Works ahead on what the sheets will need. True when nothing is left to do.
  ready(ends){
    for(const plot of this.model.plots.values())if(!settle(plot,ends))return false
    return true
  }
}
// The rectangle of a structure. One that is still to be worked on is not on any sheet.
function boundsOf(model,live){
  const def=live.def??live
  for(const plot of model.plots.values())for(const a of plot.steel)if(a.def===def){
    a.bounds??=a.outlines.reduce((all,o)=>joined(all,box(o.x,o.z,o.w,o.d,1)),box(def.x,def.z,2,2))
    return a.bounds
  }
  return null
}
function state(t){
  const roof=t.rows.at(-1)
  let open=0
  for(const a of roof?.tiles??[])if(!a.alive)open++
  return (t.rows.length*2+(roof&&damaged(t)?1:0))*64+open
}
