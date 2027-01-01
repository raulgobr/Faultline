// Scenes with the guns, fires, vehicles, people and rooms of version 0.10.
// Each scene measures itself and puts what it found under "probe".
import {floorPlan} from '/src/game/floor-plan.js'

const once=(at,action)=>({at,action})
const round=(x,n=1)=>+x.toFixed(n)
const corner=[0,1.8,20],north=[0,0,-1],plaza=[3,66,96]
const vec=(x,y,z)=>({x,y,z})
const facing=angle=>({x:0,y:Math.sin(angle/2),z:0,w:Math.cos(angle/2)})

// One event after the other from the same place, each in a slot of its own.
// An entry is [name, size, metres away, object], 0 metres means at the ear.
export function parade(list,gap=3,extra={}){
  return {seconds:list.length*gap+1,eye:corner,look:north,event:1,
    script:list.map(([kind,size=1,away=0,obj=null],i)=>once(1+i*gap,g=>g.play(kind,[away*.25,1.8,corner[2]-away],size,obj))),
    probe:m=>Object.fromEntries(list.map(([kind,size=1,away=0,obj],i)=>{
      const from=1+i*gap,to=from+gap
      return [kind+' '+size+' @'+away+(obj?.kind?' '+obj.kind:''),{lufs:round(m.momentary(from,to)),peak:m.peak(from,to),centre:m.centre(from,Math.min(to,from+.7)),
        long:m.loud(from,Math.min(to,from+3.5)),fall20:m.fall(from,to,20)}]
    })),...extra}
}
const FAR=[['rifle',1,12],['rifle',1,40],['rifle',1,110],['rifle',1,260]]

// Soldiers in a half circle, bursts of three at 750 rounds a minute.
function volley(count,from,seconds,near=22,far=95){
  const out=[]
  for(let i=0;i<count;i++){
    const a=-1.2+2.4*i/Math.max(1,count-1),d=near+(far-near)*(i*.618%1),p=[Math.sin(a)*d,1.5,corner[2]-Math.cos(a)*d]
    for(let t=from+i*.23%1.1;t<from+seconds;t+=1.05+i*.13%.5)for(let k=0;k<3;k++){
      const miss=[(i*.37+k*.51)%1-.5,.4,0],to=[corner[0]-p[0]+miss[0]*4,1.8-p[1]+miss[1],corner[2]-p[2]]
      out.push(once(t+k*.08,g=>g.play('rifle',p,1,null,to)))
    }
  }
  return out.sort((a,b)=>a.at-b.at)
}

// A vehicle under the player. `course` gives [speed, throttle] at a time.
function ride(kind,course,extra={},seconds=14){
  let craft=null
  return {seconds,eye:[0,2.2,300],look:north,event:1,
    state(t,{player,eye}){
      if(t<1||t>seconds-1.5){player.craft=null;return}
      craft??={obj:{kind,p:eye,s:vec(...(extra.size??[2,1.6,4.6])),...extra},hp:100,maxHp:100,name:kind}
      ;[craft.speed,craft.throttle]=course(t-1)
      player.craft=craft
    },
    script:[once(.5,g=>g.play('board',null,1,{kind,...extra})),once(seconds-1.4,g=>g.play('alight',null,1,{kind,...extra}))],
    probe:m=>({idle:m.loud(1.9,2.6),pull:m.loud(4,6),cruise:m.loud(8,10),after:m.loud(seconds-.6,seconds-.1),
      centre:m.centre(4,6),low:round(m.band(4,6,[30,250])-m.band(4,6,[250,4000]))})}
}
const pull=(top,time,wait=1.4)=>t=>t<wait?[0,0]:t<wait+time*2.4?[top*(1-Math.exp(-(t-wait)/time)),1]:[top*.86,.35]

// The breath under the mask: loudness of each four seconds.
const breath=(state={})=>({seconds:26,eye:[0,1.8,300],look:north,event:1,
  state(t,{player}){player.mask=t>1;player.velocity.set(0,0,0);Object.assign(player,{flying:false,grounded:true});state.move?.(t,player)},
  script:[once(1,g=>g.play('maskOn',[0,1.8,300],1)),...(state.script||[])],
  probe:m=>({on:m.momentary(1,2),street:m.loud(0,.9),
    ...Object.fromEntries([3,7,11,15,19,22].map(t=>['s'+t,round(m.momentary(t,t+3.8))]))})})

const ship={kind:'boat',craft:'lander',s:vec(30,6,9),hp:100}
const landing={seconds:20,eye:[0,3,238],look:[0,0,1],event:0,
  state(t,{arena}){
    const z=Math.max(262,330-t*8),craft=(this.craft??={...ship})
    Object.assign(craft,{p:vec(6,1,z),v:vec(0,0,z>262?-8:0),ramp:Math.min(1,Math.max(0,(t-10)/2.2))})
    arena.landings=[craft]
  },
  units:t=>t<13?[]:[{kind:'truck',hp:100,p:[6,1.2,Math.max(244,258-(t-13)*5)],v:{x:0,y:0,z:t<15.8?-5:0}}],
  script:[once(12.2,g=>g.play('rampDown',[6,1,247],3))],
  probe:m=>({under:m.loud(3,5),near:m.loud(7.5,9),chain:m.momentary(10,12),slab:m.momentary(12.2,13.2),truck:m.loud(13.5,15.5)})}

// A drive past at 16 m/s, twelve metres to the side.
const passing=(kind,extra={})=>({seconds:14,eye:[0,1.8,300],look:north,event:0,
  units:t=>[{kind,hp:90,p:[(t-7)*16,1.2,288],v:{x:16,y:0,z:0},...extra}],
  probe:m=>({coming:round(m.loud(3,4)),pass:round(m.loud(6.6,7.4)),going:round(m.loud(10,11)),
    before:round(m.pitch(4.1,5.9,[540,900]),0),behind:round(m.pitch(8.2,10,[500,860]),0)})})

// In a room of a tower: steps, a door, the war outside, and the own gun.
const home=(want,floor=0)=>({seconds:16,look:north,eye:want?[28,1.8,28]:[0,1.8,28],event:1,
  state(t,{arena,player,eye}){
    if(want){
      const tower=arena.city.towers.find(b=>Math.abs(b.x-28)<b.w/2&&Math.abs(b.z-28)<b.d/2),plan=floorPlan(tower)
      const r=plan.rooms(floor).find(r=>r.use===want)??plan.rooms(floor)[0]
      eye.set((r.x0+r.x1)/2,tower.base+floor*4+1.7,(r.z0+r.z1)/2)
      arena.inside={tower,floor}
    }
    Object.assign(player,{flying:false,grounded:true})
    player.eye.copy(eye)
    player.velocity.set(t>1&&t<5?4.6:t>5&&t<8?7.8:0,0,0)
  },
  script:[once(9,g=>g.play('glassDoor',want?[28,1.6,40]:[0,1.6,22],1)),once(11,g=>g.play('blast',[0,4,-10],9.65)),once(13,g=>g.play('shotgun',null,1))],
  probe:m=>({air:m.loud(.3,1),walk:m.momentary(2,5),run:m.momentary(6,8),door:m.momentary(9,10.5),blast:m.momentary(11,12.8),
    gun:m.momentary(13,15),gunFall:m.fall(13,16,30),blastCentre:m.centre(11,12.5),stepCentre:m.centre(2,5,32768)})})

const people=[['bodyFall',2,4],['bodyFall',7,4],['bodyFall',16,6],['groan',1,5],['groan',1,5],['groan',1,14],['panic',1,12],['panic',2,25],['panic',9,20],['stretcher',1,8],['stretcher',1,20]]
const machinery=[['board',1,0,{kind:'tank'}],['alight',1,0,{kind:'tank'}],['board',1,0,{kind:'car'}],['alight',1,0,{kind:'car'}],
  ['board',1,0,{kind:'boat'}],['horn',1,25,{kind:'car'}],['horn',1,60,{kind:'boat',s:vec(85,12,14)}],['horn',1,20,{kind:'boat',s:vec(8,3,3)}],
  ['airBrake',1,15],['rampChain',1,25],['rampDown',3,25],['glassDoor',1,4],['glassDoor',.7,4]]
const reference=[['enemyShot',1,40],['rifle',1,40],['auto'],['shoot'],['throw'],['pierce',2.8,20],['cannon',4,60],['blast',9.65,12],['blast',9.65,40],['blast',17,40],['blast',20,40],['crumple',6,15],['panic',1,20],['horn',1,25]]

// How far a sound stands out from what was there just before it, in dB.
const rise=(m,t,long,range)=>round(range?m.band(t,t+long,range)-m.band(t-.3,t-.02,range):m.loud(t,t+long)-m.loud(t-.33,t-.01))
const over=(m,count)=>Array.from({length:count},(_,i)=>rise(m,2.003+i*1.15,.09))
// Rounds that miss the head of the player by a metre and a half, from 80 m.
const cracks=Array.from({length:8},(_,i)=>2.62+i*1.61)
const close=cracks.map(t=>once(t,g=>g.play('rifle',[70,1.5,30],1,null,[-70,.3,39.5])))

// Everything at once, with the player in the middle of it.
const jet={out:false}
const station=[14,1.4,66]
const battle={sim:true,shooter:plaza,aim:[25.5,37.5,31.4],fire:36,seconds:18,eye:[0,1.8,72],look:[25,30,30],event:.2,own:false,
  state(t,{player,arena}){
    player.mask=t>1
    arena.landings=[]
    player.velocity.set(0,0,t>4&&t<9?-15:0)
    Object.assign(player,{flying:false,grounded:true})
  },
  units:t=>[{kind:'tank',hp:90,p:[-6,1.2,40+Math.sin(t*.4)*6],v:{x:0,y:0,z:2.4*Math.cos(t*.4)}},
    {kind:'ambulance',hp:90,p:[-60+t*9,1,58],v:{x:9,y:0,z:0}},{kind:'patrol',hp:75,p:[8,.9,10]},
    {kind:'helicopter',hp:90,rotorPower:1,p:[-40,38,20],v:{x:0,y:0,z:0}}],
  script:[once(1,g=>g.play('maskOn',null,1)),...volley(8,1.5,15,20,70).map(({at,action})=>once(at,g=>action({play:(kind,p,size,obj,dir)=>
      g.play(kind,[p[0],p[1],p[2]+52],size,obj,dir)}))),
    ...Array.from({length:12},(_,i)=>[once(2+i*1.15,g=>g.play('shotgun',null,1)),once(2.3+i*1.15,g=>g.play('pump',null,1))]).flat(),
    once(6,g=>g.play('petrolBurn',station,6,jet)),
    ...[3,8.3,14].map(t=>once(t,g=>g.play('cannon',[-6,2,40],4))),
    once(11,g=>{jet.out=true;g.play('petrolBlast',station,22);g.play('blast',station,13)}),
    ...close,...[4,7.4,10.2,12.8].map(t=>once(t,g=>g.play('groan',[4,1,68],1)))].sort((a,b)=>a.at-b.at),
  probe:m=>({all:m.momentary(1,17.5),whole:m.loud(2,16),guns:m.momentary(2,5),shots:over(m,12),cracks:cracks.slice(0,8).map(t=>rise(m,t,.03,[2200,9000])),
    fuel:m.momentary(11,14),peak:m.peak(0,18)})}

export const arsenal={
  'new-guns':parade([['shotgun'],['pump'],['shellDrop',1,1.6],['rifle',1,12],['rifle',1.8,2],['rifle',1.4,2],['rifle',3,3],['bulletPass',.8,2],['bulletPass',6,7],['tankShot'],
    ['petrolBurn',6,18],['petrolBlast',22,40],['petrolBlast',22,120],['petrolBlast',10,40]],5),
  'references':parade(reference,5),
  'rifle-far':parade(FAR,2),
  'rifles-one':{seconds:6,eye:corner,look:north,event:1,script:volley(1,1,4),probe:m=>({lufs:m.momentary(1,5),peak:m.peak(1,5)})},
  'rifles-many':{seconds:9,eye:corner,look:north,event:1,script:volley(9,1,7),probe:m=>({lufs:m.momentary(1,8),peak:m.peak(1,8)})},
  'petrol':{seconds:19,eye:corner,look:north,event:1,
    script:[once(1,g=>g.play('petrolBurn',[4,1,-10],6,jet)),once(7,g=>{g.play('petrolBlast',[4,1.4,-10],22);g.play('blast',[4,1.4,-10],13)})],
    state(t){jet.out=t>=7},
    probe:m=>({jet:m.loud(3,6.5),jetCentre:m.centre(3,6.5),blast:m.momentary(7,10),peak:m.peak(7,10),first:m.centre(7.05,7.2),ball:m.centre(7.4,8.4),
      tail:m.loud(10,12),fall20:m.fall(7,19,20),fall40:m.fall(7,19,40)})},
  'mask-rest':breath(),
  'mask-run':breath({move(t,p){if(t>8&&t<16)p.velocity.set(15,0,0)}}),
  'mask-hit':breath({script:[once(12,g=>g.play('armor',null,1))]}),
  'drive-tank':ride('tank',pull(14,2.6)),
  'drive-car':ride('car',pull(34,3.2)),
  'drive-truck':ride('truck',pull(21,3.6)),
  'drive-launch':ride('boat',pull(14,2.6),{size:[8.2,3,2.6]}),
  'drive-freighter':ride('boat',pull(6,6),{size:[85,14,14]}),
  'landing':landing,
  'ambulance-pass':passing('ambulance'),
  'tank-pass':passing('tank'),
  'truck-pass':passing('truck'),
  'new-people':parade(people,3),
  'new-machines':parade(machinery,4),
  'inside-lobby':home('lobby'),
  'inside-office':home('office',2),
  'outside':home(null),
  'ambulance-street':{seconds:8,eye:corner,look:north,units:t=>[{kind:'ambulance',p:[0,.9,-30],hp:75}],probe:m=>({lufs:m.loud(3,7)})},
  'battle':battle
}
