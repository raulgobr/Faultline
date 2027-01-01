import {clamp} from './game/common.js'
import {inputLabel} from './game/input-names.js'
import {lossOf} from './map-marks.js'
import {blockName,crossingAt,quarterAt,streetAt} from './game/navigation.js'
import {EAST,NATURE,NORTH,SOUTH,WEST,WORLD,flatAt,landAt} from './game/world.js'
import {bridges,coastBearing,crossingState,drawDangers,drawLayers,locator,sight} from './map-layers.js'
import {DistrictList,drawDistricts,drawVans} from './map-districts.js'
import {heartHint} from './map-hearts.js'
import {annotate,hit} from './map-names.js'
import {backdrop,damaged} from './map-paint.js'
import {arrival,doorstep,fixedPlaces,plazaOf,vehicles} from './map-places.js'
import {inLegend,legend} from './map-legend.js'
import {jumpWords} from './hud-cloak.js'
import {drawLife,drawWild} from './map-live.js'
import {reliefMap} from './map-relief.js'
import {Glass,Sheet,Watch,fit,landsNear,plateOf} from './map-sheets.js'
import {CLOSEST,WIDE,aim,inView,reveal,views,zoom} from './map-view.js'
import {listen} from './map-input.js'
import {snow} from './map-snow.js'
import {drawWind} from './map-wind.js'
import {fillHead,pageBeside} from './window-tabs.js'
import {spare} from './game/spare.js'

// The map of the city, a page of the window that Tab opens, and the radar. What stands still
// is painted once into the sheets of map-sheets.js; map-layers.js draws what moves,
// map-districts.js the state of the districts and map-names.js the symbols and names.
export {crossingState}
const $=id=>document.getElementById(id)
const text=(el,v)=>{if(el.textContent!==v)el.textContent=v}
const meters=v=>Math.round(v)+' m'
const landing={air:'Air',street:'Street',roof:'Roof'}
const touch=()=>globalThis.matchMedia?.('(pointer:coarse)').matches
const HOW='Double-click a spot to jump there.'
function vehicleHint({selected,mode}){
  if(!selected?.ride)return ''
  if(mode!=='street')return 'Choose Street to reappear beside the vehicle.'
  return touch()?'Reappear, then tap the wheel to board.':`Reappear, then press ${inputLabel('KeyE')} to board.`
}
const OPEN_EVERY=.06,RADAR_EVERY=.095,PROBE_EVERY=.4  // seconds
// The radar shows this many metres to each side, and more from this speed on.
const NEAR=67,FAR=110,CRUISE=24,FAST=62
const FRAME=.9            // of its height is inside the frame, see #mini in map.css
const AHEAD=300           // metres from which the plate of a land is made
const SPARE=1.2           // milliseconds a radar picture may paint ahead
const LOOKING=9           // and the opened map, which nobody plays behind,
const PAINTING=7          // for the relief and for everything that stands on it

export class CityMap {
  constructor(callbacks){
    this.callbacks=callbacks
    this.arena=null
    this.mode='air'
    this.height=72
    this.region='overview'
    this.view={...views.overview}
    this.full=$('island').getContext('2d')
    this.mini=$('radar').getContext('2d')
    this.plates=[]
    this.markers=[]
    this.places=[]
    this.next=0
    this.reach=NEAR
    this.visible=false
    this.head=$('city-map').querySelector('.window-head')
    this.list=new DistrictList(document.querySelector('.map-list'))
    $('adjusted').setAttribute('role','status')
    for(const el of document.querySelectorAll('[data-mark]'))legend(el.getContext('2d'),el.dataset.mark)
    this.controls()
  }
  controls(){
    listen(this,$('island'),$)
    for(const el of document.querySelectorAll('[data-landing]')){
      el.onclick=()=>{this.manual=true;this.mode=el.dataset.landing;this.refresh()}
    }
    this.regions=document.querySelectorAll('[data-map-region]')
    for(const el of this.regions)el.onclick=()=>this.frame(el.dataset.mapRegion)
    for(const el of document.querySelectorAll('[data-map-zoom]'))el.onclick=()=>this.closer(Number(el.dataset.mapZoom))
    this.specials=document.querySelectorAll('[data-when]')
    $('map-alt').oninput=e=>{this.manual=true;this.height=Number(e.target.value);this.mode='air';this.refresh()}
    $('jump').onclick=()=>this.go()
    $('map-plaza').onclick=()=>this.plaza()
    $('map-close').onclick=()=>this.callbacks.close()
    for(const tab of this.head.querySelectorAll('[data-page]'))tab.onclick=()=>this.turnTo(tab.dataset.page)
  }
  // Every other page of the window lies in the console, see window-tabs.js.
  turnTo(page){if(page!=='map')this.callbacks.turn?.(page)}
  turn(step){this.turnTo(pageBeside(this.head,'map',step))}

  // Vehicles come and go during a run, everything else stays where it is.
  prepare(arena){
    const {garage,petrol,train}=arena,stops=train?.stations?.length
    const same=this.listed===arena&&this.pumps===petrol&&this.stops===stops
    if(same&&this.waiting===garage?.length&&this.latest===garage?.at(-1))return
    this.waiting=garage?.length;this.latest=garage?.at(-1);this.pumps=petrol;this.stops=stops
    if(!same)this.fixed=fixedPlaces(arena)
    this.listed=arena
    this.places=[...this.fixed,...vehicles(arena)]
  }

  show(arena,player){
    this.visible=true
    this.arena=arena
    this.player=player
    this.look('overview')
    this.selected=null
    this.manual=false
    this.x=player.eye.x;this.z=player.eye.z
    this.next=0
    fillHead(this.head,'map',arena,this.callbacks.career)
    $('city-map').hidden=false
    this.draw(arena,player,true)
    $('island').focus({preventScroll:true})
  }
  hide(){
    this.visible=false
    this.arena=this.player=this.target=this.selected=null
    this.markers.length=0
    this.next=0
    $('city-map').hidden=true
  }
  releaseRun(){
    this.hide()
    this.savedArena=this.listed=this.latest=this.pumps=this.watch=null
    this.list.release()
    this.overview=this.close=null
    this.plates.length=0
    this.places=[]
    this.fixed=[]
  }

  // The camera. `region` names the button that is pressed, 'free' is none.
  look(region){
    this.region=region
    this.view={...views[region]}
  }
  moved(){
    this.region='free'
    delete this.view.k
    this.mark()
    this.next=0
    this.markers.length=0
  }
  closer(factor,u,v){
    if(!this.visible)return
    zoom(this.view,factor,u,v)
    this.moved()
    if(this.view.r<views.overview.r-.5)return
    this.look('overview')
    this.mark()
  }

  moveTo(x,z,place=null){
    this.x=clamp(x,WORLD.left+1.6,WORLD.right-1.6)
    this.z=clamp(z,WORLD.top+1.6,WORLD.bottom-1.6)
    this.selected=place
    if(!inView(this.view,this.x,this.z)){
      reveal(this.view,this.x,this.z)
      this.region='free'
      delete this.view.k
    }
    this.refresh()
    this.markers.length=0
  }
  // A closer view that already shows the place stays as it is.
  place(p){
    const region=quarterAt(p.x,p.z)?.id
    if(this.region!=='free'||!inView(this.view,p.x,p.z,-20)||this.view.r>WIDE){
      if(region)this.look(region)
      else{
        aim(this.view,p.x,p.z,CLOSEST*3)
        this.region='free'
        delete this.view.k
      }
    }
    if(!this.manual)this.mode='street'
    this.moveTo(p.x,p.z,p)
  }
  frame(region){
    this.look(region)
    const {k,x,z}=this.view
    if(k!=null)return this.step({x,z})
    if(region==='overview'||quarterAt(this.x,this.z)?.id===region)return this.moveTo(this.x,this.z,this.selected)
    this.step(doorstep(region))
  }
  step({x,z}){
    if(!this.manual)this.mode='street'
    this.moveTo(x,z)
  }
  pick(u,v){
    const m=hit(this.markers,u*this.size,v*this.size)
    if(m?.place&&m.place!==this.selected)return this.place(m.place)
    if(m?.goal){
      if(this.view.r>WIDE)aim(this.view,m.goal.x,m.goal.z,CLOSEST*3),this.region='free'
      return this.step(m.goal)
    }
    if(m?.region)return this.frame(m.region)
    if(m?.bridge!=null)return this.frame('bridge'+m.bridge)
    const {view}=this
    this.moveTo(view.x+(2*u-1)*view.r,view.z+(2*v-1)*view.r)
  }
  go(){
    if(this.arena.cloak?.jumpIn>0)return
    const preview=this.target
    this.refresh()
    // Reconfirm the replacement landing if a roof, street or deck disappears
    // between our last preview and the press of the arrival button.
    if(preview&&this.target&&this.target.mode===preview.mode&&this.target.deck===preview.deck&&
        Math.abs((preview.craterDepth??0)-(this.target.craterDepth??0))<.08&&
        this.target.p.distanceToSquared(preview.p)<.04)this.callbacks.jump(this.target)
  }
  // Home, for the same price as every other jump.
  plaza(){
    const target=this.arena.cloak?.jumpIn>0?null:plazaOf(this.arena)
    if(target)this.callbacks.jump(target)
  }

  // Which way the player looks on arrival: over a bridge to the other side, in
  // a district down the street towards its middle.
  heading(){
    const {target,x,z,player}=this,crossing=crossingAt(x,z)
    if(crossing){
      const outward=[0,Math.PI*.5,Math.PI,-Math.PI*.5][crossing.k]
      const beyond=landAt(player.eye.x,player.eye.z)===[NORTH,WEST,SOUTH,EAST][crossing.k]
      return beyond?outward>0?outward-Math.PI:outward+Math.PI:outward
    }
    const area=!this.selected&&target.mode==='street'?quarterAt(x,z)?.area:null
    if(area){
      const {x:u,z:v}=views[area.id],dx=u-target.p.x,dz=v-target.p.z
      return Math.abs(dx)>Math.abs(dz)?-Math.sign(dx)*Math.PI*.5:dz>0?Math.PI:0
    }
    return x===56&&z===-485?0:null
  }
  refresh(){
    if(!this.visible)return
    this.target=arrival(this)
    if(this.target)this.target.yaw=this.heading()??this.target.yaw
    this.mark()
    this.describe()
    this.next=0
  }
  mark(){
    for(const el of document.querySelectorAll('[data-landing]'))el.setAttribute('aria-pressed',String(el.dataset.landing===this.mode))
    for(const el of this.regions||[]){
      const chosen=el.dataset.mapRegion===this.region
      if(chosen&&el.getAttribute('aria-pressed')!=='true')el.scrollIntoView?.({block:'nearest',inline:'nearest'})
      el.setAttribute('aria-pressed',String(chosen))
    }
    for(const el of this.specials||[])el.hidden=!inLegend(el.dataset.when,this)
    $('map-alt').disabled=this.mode!=='air'
    $('altitude-row').classList.toggle('inactive',this.mode!=='air')
  }
  describe(){
    const {target,selected:landmark,arena}=this,p=target?.p||{x:this.x,z:this.z,y:0},title=this.titleOf(p)
    text($('map-zone'),title)
    text($('map-street'),whereabouts(p.x,p.z).filter(part=>!title.startsWith(part)).join(' · '))
    this.list.tell(arena,p.x,p.z)
    const distance=Math.hypot(p.x-this.player.eye.x,p.z-this.player.eye.z)
    const depth=target?.craterDepth
    const actual=depth?'Crater '+depth.toFixed(1)+' m deep':
      target?(target.deck?'Deck':target.mode==='street'&&p.z<NATURE.bottom&&!flatAt(p.x,p.z)?'Ground':landing[target.mode])+' at '+meters(p.y):'No landing'
    const fallback=!!target&&this.mode!==target.mode
    text($('map-coords'),[meters(distance)+' away',actual].join(' · '))
    text($('map-height'),this.mode==='air'?meters(this.height):'Auto')
    $('adjusted').classList.toggle('fallback',fallback)
    const below=target?.mode==='air'&&flatAt(p.x,p.z)?arena.craters?.heightAt(p.x,p.z):null
    const exit=depth>1.5?'Hold '+(touch()?'Rise':inputLabel('Space'))+' to fly out':''
    const hint=below<-.12?'Crater floor '+(-below).toFixed(1)+' m below street':exit||heartHint(landmark)||vehicleHint(this)||(touch()?'':HOW)
    text($('adjusted'),!target?'Select another point':fallback?(target.reason||landing[this.mode]+' unavailable')+' · '+actual:
      target.adjusted?'Nearest clear landing · '+actual:hint)
    this.offer()
  }
  // What was chosen and what has become of it, or the district, or the bridge.
  titleOf({x,z}){
    const {selected:a,arena}=this,crossing=crossingAt(x,z)
    if(a)return withState(a.name,lossOf(a)||a.tower&&damaged(a.tower)&&'Damaged')
    if(!crossing)return quarterAt(x,z)?.name??blockName(x,z).zone
    const state=crossingState(bridges(arena).find(b=>b.k===crossing.k))
    return withState(crossing.name,state!=='Open'&&state)
  }
  // What the jump costs at this moment, or how long it is not possible yet. The seconds run
  // on, so this is looked up for every picture.
  offer(){
    const {cloak}=this.arena,[button,sentence,tone]=jumpWords(cloak)
    text($('jump-label'),button)
    text($('jump-cost'),sentence)
    for(const name of ['good','warn','bad'])$('jump-cost').classList.toggle(name,name===tone)
    $('jump').disabled=!this.target||cloak?.jumpIn>0
    $('map-plaza').disabled=cloak?.jumpIn>0
  }

  // Looks what has changed in the city and marks it on all sheets.
  survey(arena,t){
    if(this.savedArena!==arena){
      this.savedArena=arena
      this.watch=new Watch(arena)
      this.prepared=false
      this.plates.length=0
      this.overview=new Sheet()
      this.close=new Glass()
      this.soil=box=>{
        for(const a of this.plates)a.soil(box)
        this.overview.soil(box)
        this.close.soil(box)
      }
    }
    this.watch.look(this.soil,t)
  }
  plate(land,view){
    let sheet=this.plates.find(a=>a.land===land)
    if(sheet)fit(sheet,view)
    else this.plates.push(sheet=plateOf(land,view))
    return sheet
  }
  // What the country looks like is worked out bit by bit. The sheets that show it
  // hear about every piece that has got better.
  explore(ends,view,scale){
    return reliefMap().work(ends,view,scale,this.better??=box=>{this.overview?.soil(box);this.close?.soil(box)})
  }
  draw(arena,player,force=false){
    const t=performance.now()/1000,dug=this.savedArena===arena&&this.watch.dug
    if(t<this.next&&!force&&!dug){
      // The first seconds of a run: what the opened map needs is got ready.
      if(!this.visible&&!this.prepared&&this.savedArena===arena){this.ahead(spare.open(SPARE));spare.close()}
      return
    }
    this.prepare(arena)
    if(this.visible&&(force||dug||t>=(this.nextProbe||0))){
      this.nextProbe=t+PROBE_EVERY
      this.refresh()
    }
    this.next=t+(this.visible?OPEN_EVERY:RADAR_EVERY)
    this.survey(arena,t)
    if(this.visible)this.chart(arena,player,t,force)
    else this.radar(arena,player,t)
  }

  chart(arena,player,t,force){
    const {full:c,view,watch,overview,close}=this,scale=c.canvas.width/(2*view.r),size=c.canvas.clientWidth||600
    const k=clamp(2*view.r/size,.3,7),whole=this.region==='overview',side=2*view.r
    const left=view.x-view.r,top=view.z-view.r,box=this.frameBox??={}
    Object.assign(box,{left,top,right:left+side,bottom:top+side})
    this.explore(performance.now()+(reliefMap().rough?LOOKING:LOOKING*6),box,scale)
    if(whole&&(overview.scale!==scale||overview.left!==left||overview.top!==top))overview.cover(left,top,side,side,scale)
    // Whoever drags the map sees the last picture move. The new one comes bit by bit.
    const there=whole||close.look(left,top,side,scale,t,force||this.region!=='free'),sheet=whole?overview:close.sheet
    if(there)sheet.paint(watch.model,null,force?Infinity:performance.now()+PAINTING)
    if(sheet.fresh)this.next=t
    const ends=performance.now()+SPARE,{x,z}=player.eye,near={left:x-NEAR,right:x+NEAR,top:z-NEAR,bottom:z+NEAR}
    for(const land of landsNear(x,z,0))this.plate(land,near).paint(watch.model,null,ends)
    c.setTransform(scale,0,0,scale,-left*scale,-top*scale)
    whole?sheet.draw(c):close.draw(c,overview,box)
    drawWild(c,arena,view,scale,t)
    drawDistricts(c,arena,view,k,{wide:view.r>WIDE})
    drawLayers(c,arena,view,k,t,this.region==='overview')
    drawLife(c,arena,view,k,t)
    drawWind(c,arena,view,k)
    this.size=size
    annotate(c,this,{arena,player},view,size,true)
    drawVans(c,arena,view,k,this.markers.filter(m=>m.region),size)
    drawDangers(c,arena,view,k,t)
    locator(c,player,k)
    if(this.target)sight(c,this.target,k,t)
    this.offer()
    this.list.refresh(arena)
  }

  radar(arena,player,t){
    if(arena.meridian?.silent>0)return snow(this.mini,t)
    const c=this.mini,{x,z}=player.eye,{watch}=this,ends=spare.open(SPARE)
    const speed=player.craft?.speed??player.velocity?.length?.()??0
    const wanted=NEAR+(FAR-NEAR)*clamp((Math.abs(speed)-CRUISE)/(FAST-CRUISE),0,1)
    this.reach=Math.abs(wanted-this.reach)<.4?wanted:this.reach+(wanted-this.reach)*.14
    const r=this.reach,view=this.window??={tall:FRAME},scale=c.canvas.width/(2*r),k=.77*r/NEAR
    Object.assign(view,{x,z,r,left:x-r,right:x+r,top:z-r,bottom:z+r})
    c.setTransform(scale,0,0,scale,(r-x)*scale,(r-z)*scale)
    backdrop(c,view,scale)
    let busy=false
    for(const land of landsNear(x,z,AHEAD)){
      const sheet=this.plate(land,view)
      busy||=sheet.soiled.length>0
      sheet.paint(watch.model,view,ends)
      if(land.left-10<view.right&&land.right+10>view.left&&land.top-10<view.bottom&&land.bottom+10>view.top)sheet.draw(c)
    }
    // Out in the country the ground under the player comes first.
    if(!busy&&this.explore(ends,view,scale))this.ahead(ends)
    spare.close()
    drawWild(c,arena,view,scale,t,true)
    drawDistricts(c,arena,view,k,{radar:true})
    coastBearing(c,view,k)
    drawLayers(c,arena,view,k,t)
    drawLife(c,arena,view,k,t)
    annotate(c,this,{arena,player},view,180,false)
    drawVans(c,arena,view,k)
    drawDangers(c,arena,view,k,t)
    locator(c,player,k)
  }
  // While nothing else is to be painted, the overview is kept ready.
  ahead(ends){
    const {overview,full,watch}=this,{x,z,r}=views.overview,scale=full.canvas.width/(2*r)
    if(!(scale>0)||!watch.ready(ends)||performance.now()>=ends)return
    if(overview.scale!==scale)overview.cover(x-r,z-r,2*r,2*r,scale)
    if(!this.explore(ends,this.window??overview,0))return
    overview.paint(watch.model,null,ends)
    if(!overview.soiled.length)this.prepared=true
  }
}

const withState=(name,state)=>state?name+' · '+state:name
// The street and the part of the town.
function whereabouts(x,z){
  return [streetAt(x,z),blockName(x,z).zone].filter((part,i,all)=>part&&all.indexOf(part)===i)
}
