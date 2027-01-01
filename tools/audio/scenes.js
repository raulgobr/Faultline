// Listening positions and scripted events. Static scenes play sounds in the
// real city without breaking it. Simulated scenes run the arena and forward
// its events exactly as src/main.js does.
import {flights,course,shot,warn,standout} from './flight.js'
import {arsenal} from './arsenal.js'
import {news} from './city.js'
import {land} from './land.js'

const once=(at,action)=>({at,action})
const boom=(p,size=9.65)=>g=>g.play('blast',p,size)
// The same avenue corner throughout, with clear and covered points around it.
const corner=[0,1.8,20], avenue=[0,1.8,225], north=[0,0,-1]
const plaza=[3,66,96], pavement=[-3,2.2,72]
const single=(p,extra={})=>({seconds:7,eye:corner,look:north,event:1,script:[once(1,boom(p))],...extra})
const takes=['crack','fireball','thump','roll','debris','slam','knock','rupture','groan','crumple','shards','round','cries']
// One of everything, two seconds apart, for balancing one against another.
// The number after a name is its size.
export const roll=[['hover'],['click'],['equip'],['slow'],['hit'],['alert'],['armor'],['dispatchWarning'],['reacquire'],
  ['shoot'],['auto'],['throw'],['grapple'],['grab'],['slash'],['axeSwing'],['metalCut'],['woodCut'],['glassCut'],['concreteCut'],
  ['pierce',2.8,20],['spark',1,8],['enemyShot',1,40],['cannon',4,60],['turretSettle',1,30],['horn',1,25],['panic',1,20],['splash',9,30],
  ['fire',2,12],['snap',4,30],['shatter',5,15],['shatter',12,30],['crumple',1,10],['crumple',6,15],['creak',4,30],['creak',9,30],
  ['impact',1.5,8],['impact',4,20],['impact',8,25],['impact',24,60],['clack',6,8],['tinkle',6,8],['well',5,30],['meteor',14,30],['vanish'],['arrival'],['disabled']]
// A block crushes the storeys below it, faster and faster, as the collapse
// code reports it: windows first, then the floor, then the block itself lands.
const storeys=Array.from({length:14},(_,i)=>{
  const y=58-4*i,speed=Math.sqrt(9+48*i),at=1+(speed-3)/6
  return once(at,g=>{
    for(const [x,z] of [[1,0],[-1,0],[0,1],[0,-1]]){
      const p=[28+x*14,y,28+z*14]
      g.play('facadeBurst',p,14)
      g.play('shatter',p,6,{glazing:.6})
    }
    g.play('crushFront',[28,y,28],14,{width:28,depth:28,storeys:1,volume:110,speed})
  })
})
const landing=once(5.6,g=>{
  g.play('chunkHit',[30,2,34],16,{mass:2100,speed:24})
  g.play('impact',[30,2,34],16,{kind:'falling',materialMass:1600,velocity:null})
  g.play('dust',[30,2,34],16)
})
// Everything at once: a collapse, gunfire, two jets that pass almost together
// as they do in the game, two missiles close behind each other and the warning.
const raid=(()=>{
  const first=course({eye:plaza,up:60,side:20,at:6}),second=course({eye:plaza,up:75,side:-30,at:6.35,speed:-150})
  const near=shot(plaza,{start:5}),next=shot(plaza,{start:5.6,miss:9,dir:-1})
  return {units:t=>[first.jet(t),second.jet(t)],missiles:t=>[near.missile(t),next.missile(t)],script:[
    ...warn,once(5,g=>g.play('missileLaunch',[plaza[0]-400,plaza[1]+1,plaza[2]-5],1)),
    once(5.6,g=>g.play('missileLaunch',[plaza[0]+400,plaza[1]+1,plaza[2]-9],1)),
    once(6,g=>g.play('jetPass',first.where(6),first.miss)),once(6.35,g=>g.play('jetPass',second.where(6.35),second.miss)),
    ...Array.from({length:40},(_,i)=>once(4+i*.122,g=>g.play('auto',plaza,1)))].sort((a,b)=>a.at-b.at)}
})()
const tower={sim:true,shooter:plaza,aim:[25.5,37.5,31.4],fire:36,event:.2}

export const scenes={
  'blast-near':single([4,3,6.5]),
  'blast-street':single([0,6,-60]),
  'blast-far':single([0,4,-125],{eye:avenue}),
  'blast-distant':single([0,8,-600],{eye:avenue,seconds:9}),
  'blast-open':single([0,4,-25]),
  'blast-occluded':single([45,4,20]),
  'blast-aloft':single([3,170,51],{eye:[3,190,96]}),
  'meteor-near':single([6,0,-15],{script:[once(1,boom([6,0,-15],17))]}),
  // Four identical shots at one wall. Listen for a repeated recording.
  'blast-repeat':{seconds:9,eye:corner,look:north,event:1,
    script:[1,2.5,4,5.5].map(t=>once(t,boom([0,6,-40])))},
  // Thirty slabs land in one frame, four times over.
  'impacts-30':{seconds:7,eye:corner,look:north,event:1,script:[1,1.5,2,2.5].map(t=>once(t,g=>{
    for(let i=0;i<30;i++){
      const a=i*2.39996,r=8+i*1.7,p=[Math.cos(a)*r*.3,1,corner[2]+Math.sin(a)*r]
      g.play('impact',p,3+i%5*4.2)
      g.land(p,90+i*170)
    }
  }))},
  // A pebble strikes 60 ms before each heavy section.
  'pebble-first':{seconds:6,eye:corner,look:north,event:1,script:[1,3].flatMap(t=>[
    once(t,g=>g.play('impact',[0,1,-6],1.1)),once(t+.06,g=>g.play('impact',[0,1,-10],24))])},
  'collapse-near':{...tower,seconds:13,eye:pavement,look:[24,22,28]},
  'collapse-player':{...tower,seconds:13,eye:plaza,look:[25.5,37.5,31.4],own:true},
  'collapse-far':{...tower,seconds:15,eye:[56,3,-470],look:[25.5,30,31.4]},
  'collapse-slow':{...tower,seconds:16,eye:plaza,look:[25.5,37.5,31.4],own:true,slow:t=>t>2.4&&t<9},
  'storeys':{seconds:10,eye:pavement,look:north,event:1,script:[...storeys,landing]},
  'storeys-far':{seconds:11,eye:[56,3,-470],look:[0,0,1],event:1,script:[...storeys,landing]},
  'mayhem':{sim:true,shooter:plaza,own:true,seconds:16,eye:plaza,look:[25.5,37.5,31.4],event:.2,
    volley:[[25.5,37.5,31.4,0],[-28,22,28,0],[28,18,28,3],[84,30,28,0],[-28,14,28,0],[84,20,84,0]]},
  ...flights,
  ...arsenal,...news,...land,
  'warning-collapse':{...tower,seconds:13,eye:plaza,look:[25.5,37.5,31.4],own:true,script:warn,probe:(m,{beep})=>standout(m,beep)},
  'air-raid':{sim:true,shooter:plaza,own:true,seconds:14,eye:plaza,look:[25.5,37.5,31.4],event:.2,...raid,
    volley:[[25.5,37.5,31.4,0],[-28,22,28,0],[28,18,28,3],[84,30,28,0],[-28,14,28,0],[84,20,84,0]],
    probe:(m,{beep})=>standout(m,beep)},
  'autocannon':{seconds:5,eye:corner,look:north,event:1,script:Array.from({length:18},(_,i)=>once(1+i*.122,g=>{
    g.play('auto',corner,1);g.play('pierce',[1,5,-22],2.8)}))},
  'ambience-street':{seconds:8,eye:corner,look:north},
  'ambience-sky':{seconds:8,eye:[3,210,96],look:north},
  'ambience-flight':{seconds:8,eye:[3,120,232],look:north,fly:t=>Math.min(57,t*19)},
  'ambience-indoors':{seconds:8,eye:[28,22,28],look:north},
  'siren-street':{seconds:8,eye:corner,look:north,units:t=>[{kind:'patrol',p:[0,.9,-30],hp:75}]},
  'siren-covered':{seconds:8,eye:corner,look:north,units:t=>[{kind:'patrol',p:[50,.9,20],hp:75}]},
  'siren-far':{seconds:8,eye:corner,look:north,units:t=>[{kind:'patrol',p:[0,.9,-225],hp:75}]},
  'helicopter-pass':{seconds:10,eye:corner,look:north,
    units:t=>[{kind:'helicopter',p:[-150+t*30,42,-20],v:{x:30,y:0,z:0},hp:90,rotorPower:1}]},
  'fire-near':{seconds:6,eye:corner,look:north,fires:[[5,1,9]]},
  'chainsaw':{seconds:7,eye:corner,look:north,
    saw:t=>t<.5||t>6?null:{kind:'chainsaw',running:t>1.5,contact:t>3&&t<4.5?.9:0}},
  'roll-call':{seconds:roll.length*2+2,eye:[0,1.8,-300],look:north,
    script:roll.map(([kind,size=1,away=1],i)=>once(1+i*2,g=>g.play(kind,[away*.3,2,-300-away],size)))},
  // Every recording on its own, two takes each.
  'palette':{seconds:takes.length*4+2,eye:[0,400,0],look:north,
    script:takes.flatMap((name,i)=>[0,2].map(k=>once(.5+i*4+k,g=>g.raw(name))))}
}
