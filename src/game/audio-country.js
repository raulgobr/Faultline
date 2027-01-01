import {TAU,limit,finite,random,afar} from './audio-space.js'
import {NATURE,groundAt} from './world.js'
import {BIOME,RESERVOIR,biomeAt} from './terrain.js'

// The open land in the north when nothing happens: wind in leaves, in needles
// and over the ridges, brooks, birds by day, an owl by night, a woodpecker, far
// cow bells, crickets. What grows around the listener decides, so one place
// fades into the next. The wind follows the weather and the height. Everything
// that lives falls silent after a bang (see audio-ambience.js).

// The middle of every brook, from its spring to the sea, as tools/terrain/plan.mjs
// has dug them. The first one leaves the lake, the second one comes from the dam.
export const BROOKS=[[[-420,-1215],[-398,-1168],[-352,-1128],[-344,-1092],[-330,-1062]],
  [[505,-1345],[520,-1290],[498,-1235],[478,-1180],[486,-1130],[456,-1096],[440,-1060]]]
const BROOK=['brook'],FALL=['fall']
const NAMES=['leaves','needles','ridge','ridge howl','brook','fall','grasshoppers','field crickets','birdsong','rustle']
const NORTHWARD=70                // metres before the land begins at which it is heard
const LOOK=.35                    // seconds between two looks around
const RINGS=[[0,1,2.2],[22,6,1],[60,8,.5]] // [metres, probes, weight]
const PINES=70                    // metres of height above which only conifers grow
const HIGH=120                    // metres over the ground at which the land is lost
const STRONG=15                    // metres a second at which the woods roar
const blow=wind=>wind?Math.hypot(finite(wind.x),finite(wind.z)):3
const spot=()=>({level:1,high:1,pan:0,rate:1,distance:0,cut:20000})
const ease=(from,to,dt,time)=>to+(from-to)*Math.exp(-dt/time)
const SPILL={x:RESERVOIR.dam.x,z:RESERVOIR.dam.z+16}

// The nearest place of a brook, and how steep it runs there. Fills `out`.
export function nearestWater(x,z,out){
  let near=Infinity
  for(const line of BROOKS)for(let i=1;i<line.length;i++){
    const [ax,az]=line[i-1],[bx,bz]=line[i],dx=bx-ax,dz=bz-az
    const u=limit(((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz),0,1),px=ax+dx*u,pz=az+dz*u,d=Math.hypot(px-x,pz-z)
    if(d<near){near=d;out.x=px;out.z=pz}
  }
  return near
}

// Seconds between two calls, and where they come from around the listener.
const CALLS=[
  {kind:'birdSong',every:[1.6,6],from:[9,48,5,16],when:s=>s.day*(.35*s.meadow+s.wood)*s.low},
  {kind:'cuckoo',every:[22,60],from:[90,190,8,20],when:s=>s.day*(s.wood>.12?1:0)*s.low},
  {kind:'woodpecker',every:[13,38],from:[35,110,7,15],when:s=>s.day*limit(s.wood*2,0,1)},
  {kind:'owl',every:[13,34],from:[35,120,7,16],when:s=>s.night*limit(s.wood*2.4,0,1)},
  {kind:'howl',every:[70,180],from:[260,420,10,40],when:s=>s.night*(s.wood+s.rock>.3?1:0)},
  {kind:'cowbell',every:[2.2,8],from:[60,170,1,6],when:s=>(1-.7*s.night)*limit(s.meadow*1.6,0,1)*s.alp}
]

export class Country{
  constructor(){
    this.water={x:0,y:0,z:0}
    this.brook=spot();this.fall=spot()
    this.calls=CALLS.map(call=>({...call,due:0}))
    this.place={wood:0,meadow:0,crop:0,rock:0,snow:0,wild:0,pines:0,alp:0,low:0,ground:0,reach:Infinity}
    this.state={...this.place,day:1,night:0}
    this.reset()
  }
  reset(){
    this.time=null
    this.next=0
    this.share=0                  // how much of the land there is, 0 in the city
    this.active=false
    for(const call of this.calls)call.due=0
  }
  // How little of a city there is, 0 to 1.
  get wild(){return this.share*this.state.wild}
  // How much of what grows around the ear.
  look(eye,t){
    this.next=t+LOOK
    const {place,water}=this
    let wood=0,meadow=0,crop=0,rock=0,snow=0,flat=0,all=0
    for(const [r,n,weight] of RINGS)for(let k=0;k<n;k++){
      const a=k/n*TAU+r,x=eye.x+Math.cos(a)*r,z=eye.z+Math.sin(a)*r
      all+=weight
      if(z>NATURE.bottom){flat+=weight;continue}
      const biome=biomeAt(x,z)
      if(biome===BIOME.FLAT)flat+=weight
      else if(biome===BIOME.WOOD)wood+=weight
      else if(biome===BIOME.MEADOW)meadow+=weight
      else if(biome===BIOME.CROP)crop+=weight
      else if(biome===BIOME.ROCK)rock+=weight
      else if(biome===BIOME.SNOW)snow+=weight
    }
    const ground=eye.z<NATURE.bottom?groundAt(eye.x,eye.z):0,over=Math.max(0,eye.y-ground-3)
    place.wood=wood/all;place.meadow=meadow/all;place.crop=crop/all;place.rock=rock/all;place.snow=snow/all;place.wild=1-flat/all
    place.pines=limit((ground-20)/PINES,.3,1)
    place.ground=ground
    place.low=1/(1+(over/HIGH)**2)
    place.alp=ground>8&&ground<260?1:.35
    place.reach=nearestWater(eye.x,eye.z,water)
    water.y=water.z<NATURE.bottom?groundAt(water.x,water.z)+.5:0
  }
  step(ear,loops,arena,mood,player,t){
    const {eye}=ear,near=!!arena&&eye.z<NATURE.bottom+NORTHWARD
    if(!near){
      if(this.active){this.active=false;this.share=0;loops.hush(NAMES,.8)}
      return
    }
    if(!this.active||t>=this.next)this.look(eye,t)
    const dt=limit(t-(this.time??t),0,.25),{state,place}=this,first=!this.active
    this.time=t
    this.active=true
    this.share=limit((NATURE.bottom+NORTHWARD-eye.z)/110,0,1)
    // From one place to the next in a second or two.
    for(const name in place)state[name]=first?place[name]:ease(state[name],place[name],dt,1.1)
    const calm=finite(mood?.quiet,1)*finite(mood?.dry,1),own=player?.craft?.obj?.3:1
    state.night=finite(mood?.night)
    state.day=1-state.night
    const wind=limit(blow(arena.weather?.wind)/STRONG,0,1.6),walls=(ear.home?.35:1)*own*this.share,cut=ear.home?800:own<1?1800:20000
    this.air(ear,loops,wind,walls,cut,t)
    this.streams(ear,loops,arena,walls,cut)
    this.life(loops,calm,walls,cut,t)
    // Corn and grass at the legs of whoever runs through them, see country-cover-wear.js.
    const rustle=finite(arena.cover?.wear.rustle)
    loops.set('rustle',{texture:'leafage',hz:2100+900*rustle,q:.2,level:.26*rustle*own,pitch:.95+.25*rustle,smooth:.06,cut})
    for(const call of this.calls)this.call(ear,call,calm*this.share,t)
  }
  // Two slow swells never meet twice in the same way, so no gust is like another.
  air(ear,loops,wind,walls,cut,t){
    const {state}=this,{wood,pines,low,ground}=state
    const gust=.62+.24*Math.sin(t*.37+2.1*Math.sin(t*.19))+.14*Math.sin(t*1.13+1.4*Math.sin(t*.41)),force=.32+.95*wind
    const crowns=limit(wood*1.5,0,1)*low*force*gust
    loops.set('leaves',{texture:'leafage',hz:3300,q:.16,level:.16*crowns*(1.05-.8*pines)*walls+.03*state.crop*force*gust*low*walls,pitch:.9+.12*gust,smooth:.4,cut})
    loops.set('needles',{texture:'sough',hz:620+260*gust,q:.18,level:.3*crowns*pines*walls,pitch:.86+.2*gust,smooth:.4,cut})
    // Above the trees there is nothing to stop it.
    const high=limit((ground-110)/230,0,1),bare=limit(state.rock+state.snow+high*.7,0,1)*(.25+.75*high)
    loops.set('ridge',{texture:'air',hz:240+330*gust*force,q:.5,level:.29*bare*(.5+wind)*gust*walls,smooth:.5,cut})
    loops.set('ridge howl',{texture:'air',hz:520+260*gust+130*Math.sin(t*.29),q:7,level:.16*bare*high*(.3+wind)*gust**2*walls,smooth:.5,cut})
  }
  streams(ear,loops,arena,walls,cut){
    const {state,water,brook,fall}=this,broken=arena.reservoir?.broken
    if(state.reach<130){
      afar(ear,water,5,brook)
      brook.cut=Math.min(brook.cut,cut)
      loops.set('brook',{texture:'brooklet',hz:1500,q:.12,level:.21*(.25+.75*brook.high)*walls,smooth:.25,from:brook})
    }else loops.hush(BROOK,.6)
    // What the lake has too much of falls down the face of the dam.
    const far=Math.hypot(ear.eye.x-SPILL.x,ear.eye.z-SPILL.z)
    if(far<420&&!broken){
      SPILL.y??=groundAt(SPILL.x,SPILL.z)+4
      afar(ear,SPILL,9,fall)
      fall.cut=Math.min(fall.cut,cut)
      loops.set('fall',{texture:'cascade',hz:620,q:.12,level:.42*(.3+.7*fall.high)*walls,smooth:.3,from:fall})
    }else loops.hush(FALL,.6)
  }
  life(loops,calm,walls,cut,t){
    const {state}=this,{day,night,wood,meadow,crop,low}=state,grass=limit(meadow+crop,0,1),warm=limit(1.4-state.ground/190,0,1)
    loops.set('birdsong',{texture:'chorus',hz:3300,q:.14,level:.075*day*calm*low*limit(wood*1.3+.55*grass,0,1)*warm*walls,smooth:.6,cut})
    loops.set('grasshoppers',{texture:'meadow',hz:6200,q:.3,level:.035*day*calm*low**2*grass*warm*walls,smooth:.6,cut})
    loops.set('field crickets',{texture:'crickets',hz:4300,q:.25,level:.075*night*calm*low**2*limit(grass+.35*wood,0,1)*warm*walls*(.88+.12*Math.sin(t*.7)),pitch:.96,smooth:.6,cut})
  }
  call(ear,call,share,t){
    if(!call.due){call.due=t+random(.6,call.every[1]*.6);return}
    if(t<call.due)return
    call.due=t+random(...call.every)
    if(Math.random()>share*call.when(this.state))return
    const [inner,outer,low,high]=call.from,a=random(0,TAU),d=random(inner,outer),x=ear.eye.x+Math.cos(a)*d,z=ear.eye.z+Math.sin(a)*d
    if(z>NATURE.bottom)return
    const biome=biomeAt(x,z)
    // Bells need a meadow below them and birds something to sit on.
    if(biome===BIOME.WATER||call.kind==='cowbell'&&biome!==BIOME.MEADOW)return
    ear.play(call.kind,{x,y:groundAt(x,z)+random(low,high),z},1)
  }
}
