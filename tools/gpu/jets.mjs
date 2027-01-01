// The airliners over the open sea south of the city, every type with its own paint:
//   JETS=narrow:sealark,wide:crown node tools/gpu/run.mjs jets --areas=pinewood [--only=jets-front,jets-wide-nose]
// POSE='{"flaps":1,"gear":.5}' moves their parts, HIGH=20 lifts them, SPREAD=1.3 shows
// the pieces they break into. --look=night lights their lamps.
import {TYPES} from '../../src/game/airliner-types.js'

const {JETS='narrow:sealark',POSE='{}',HIGH='0',SPREAD='0',STATE='docked'}=process.env
const list=JETS.split(',').map(a=>a.split(':')),stage=[0,.26+Number(HIGH),1064],GAP=8
const wide=list.reduce((s,[type])=>s+TYPES[type].span+GAP,-GAP),long=Math.max(...list.map(([type])=>TYPES[type].long))
let x=stage[0]-wide/2
const places=list.map(([type,livery])=>{const {span}=TYPES[type],at=x+span/2;x+=span+GAP;return {type,livery,x:at}})
const put=`(async()=>{
  const {arena}=run,{makeAirliner}=await import('/src/game/airliner-models.js'),{drawAirliner,newPose}=await import('/src/game/airliner-draw.js')
  const {ID}=await import('/src/game/common.js'),spread=${Number(SPREAD)}
  const planes=${JSON.stringify(places)}.map(({type,livery,x})=>Object.assign(makeAirliner(type,livery),{state:${JSON.stringify(STATE)},p:vec(x,${stage[1]},${stage[2]}),pose:{...newPose(),...${POSE}}}))
  arena.airtraffic={name:'airtraffic',planes,time:0,stands:new Map(),damage:{burning:[],falls:[]}}
  arena.systems.push(arena.jets={name:'jets',planes,draw(scene,view,castShadows){
    for(const a of this.planes){
      if(!spread){drawAirliner(scene,a,a.p,a.q,castShadows);continue}
      for(const b of a.pieces){
        const p=b.at.clone().multiplyScalar(spread).setY(b.at.y).add(a.p),near=scene.closeTo(p.distanceToSquared(scene.eye),b.s.length()*.5)
        ;(near?scene.moving.close:scene.moving).place(scene.model(b.all??=[...b.parts,...b.inside]),p,ID)
        if(castShadows)scene.shadowObjects.place(scene.model(b.all),p,ID)
      }
    }
  }})
  renderer.enter(arena)
  return planes.map(a=>a.name+' '+a.pieces.reduce((s,b)=>s+b.parts.length,0))
})()`
const reach=Math.max(wide,long),[cx,cy,cz]=stage,tall=reach*.09
const views={front:[-.5,.14,-.72],rear:[.5,.2,.72],side:[-.95,.05,0],top:[-.02,1.1,.02],three:[-.42,.34,-.56]}
// The same places on every type, in its own measures.
function closeUps({type,x:px},i){
  const t=TYPES[type],{long:l,r,axis,sill,wing,span}=t,[ex,ey,ez,er]=t.engines[0],[gx,gz]=t.gear.main[0],n=-l/2,s=r/1.98,door=t.doors[0][0]
  const at=(name,eye,target,fov=50)=>({shot:`jets-${type}-${name}`,eye:[px+eye[0],cy+eye[1],cz+eye[2]],target:[px+target[0],cy+target[1],cz+target[2]],fov})
  return [
    at('nose',[-5*s,axis*.62,n-4.5*s],[0,axis*.92,n+2.6*s],46),
    at('cockpit',[-3.2*s,axis+r*.95,n-1.1*s],[0,axis+r*.35,n+3*s],46),
    at('door',[-r-3.2,sill+1.1,door-2],[-r,sill+1,door+.9],50),
    at('gear',[-gx-3.9*s,1.3,gz-3.7*s],[-gx,1.35*s,gz],50),
    at('engine',[-ex-3.6*er,ey+er*.15,ez-4.6*er],[-ex,ey,ez+er*.7],50),
    at('exhaust',[-ex-3*er,ey+er*.4,ez+6.6*er],[-ex,ey,ez+er*1.2],50),
    at('wing',[-span*.36,wing.tip+2.4*s,wing.root+l*.34],[-span*.18,wing.y,wing.root+l*.14],56),
    at('tail',[-9*s,axis+r*1.5,l/2+5*s],[0,t.high*.62,l/2-3.2*s],54),
    at('belly',[-1.6*s,.9,wing.root-l*.05],[1.1*s,axis-r*.8,wing.root+l*.2],70),
    at('walk',[-span*.3,1.7,n+l*.02],[0,axis,n+l*.34],74),
    at('open',[-span*.24,axis+2.5*s,n+l*.04],[0,axis,n+l*.36],56)
  ]
}
export const jets=[{tick:1},{eval:put},{tick:1},
  ...Object.entries(views).map(([name,[a,b,c]])=>({shot:'jets-'+name,eye:[cx+a*reach,Math.max(.6,cy+tall+b*reach),cz+c*reach],target:[cx,cy+tall,cz],fov:46})),
  {shot:'jets-night',look:'night',eye:[cx-.34*reach,cy+2.2,cz-.5*reach],target:[cx,cy+tall*.8,cz],fov:60},
  ...places.flatMap(closeUps)
]

// The planes that stay at the old terminal, as the player meets them on foot:
//   node tools/gpu/run.mjs jetsgate --areas=airport [--look=night]
export const jetsgate=[{tick:2},
  {shot:'gate-walk',eye:[33,1.9,668],target:[56,4.2,640],fov:62},
  {shot:'gate-nose',eye:[46,2,617],target:[57,4.4,634],fov:60},
  {shot:'gate-row',eye:[-22,9,690],target:[60,3,640],fov:50},
  {shot:'gate-freighter',eye:[162,2.2,690],target:[197,6,644],fov:66},
  {shot:'gate-bizjet',eye:[-123,1.9,612],target:[-135.5,2.4,628],fov:56},
  {shot:'gate-air',eye:[20,46,742],target:[90,0,634],fov:52},
  {shot:'gate-night',look:'night',eye:[28,2.4,676],target:[58,5,636],fov:62}
]
// One of them is blown up: torn sections, seats, fuel on fire.
const hit=(id,name,x,power)=>`(()=>{const s=run.arena.structures.list.find(s=>s.name==='${name}'&&Math.abs(s.p.x-(${x}))<1),m=s.ids.get('${id}');run.arena.blast(m.p.clone().add(vec(0,.4,0)),${power},vec(0,-1),null);return s.members.filter(m=>m.standing).map(m=>m.id).join(' ')})()`
export const jetsbreak=[{tick:2},{eval:hit('nose','BREAKWATER AIR',-42,7)},{tick:70},
  {shot:'break-nose',eye:[-51,2.1,618],target:[-41,3.2,634],fov:58},
  {eval:hit('wingR','BREAKWATER AIR',56,9.65)},{tick:30},{eval:hit('wingR','BREAKWATER AIR',56,9.65)},{tick:240},
  {shot:'break-hull',eye:[36,4,668],target:[57,2.5,642],fov:62},
  {shot:'break-near',eye:[44,2.2,636],target:[56,2.4,640],fov:66}
]
