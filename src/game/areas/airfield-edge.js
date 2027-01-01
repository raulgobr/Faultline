import {MAT as M,ID,part,rot,vec} from '../common.js'
import {FENCE} from '../airfield-plan.js'
import {AMBER,BLACK,CHALK,FLOOR,GALV,SIDES,STEEL,STONE,WHITE,YELLOW,lamp,quarter,trim} from './airport-parts.js'
import {fence,put} from './fort-yard.js'
import {LIGHT} from './airfield-lights.js'

// The edge of the field: the fence with its gates and cameras, and the hill outside of
// it from which people watch the planes.
const PANEL=21,NORTH=700
// Gates for the fire tenders: side of the fence, place along it and width. Those at the
// ends of taxiway A stand open: police and fire brigade come in there from the ring
// road, see FIELD_WAY in street-net.js. Nothing solid may stand in the middle 14 m.
const GATES=[{side:-1,at:952,wide:17,open:true,name:'GATE 21'},{side:0,at:380,wide:9,open:false,name:'GATE 22'},{side:1,at:952,wide:17,open:true,name:'GATE 23'}]
const CAMERAS=[...SIDES.flatMap(s=>[720,984,1420].map(z=>[s*(FENCE.x1-1.4),z])),...[-660,-280,280,660].map(x=>[x,FENCE.z1-1.4])]

function run(kit,x,z,length,yaw,gates){
  // From one gate to the next in panels of about the same length.
  const along=yaw===0?x:z,cuts=[along,...gates.flatMap(g=>[g.at-g.wide/2,g.at+g.wide/2]),along+length]
  for(let i=0;i<cuts.length;i+=2){
    const from=cuts[i],long=cuts[i+1]-from,n=Math.round(long/PANEL),step=long/n
    for(let k=0;k<n;k++){
      const u=from+(k+.5)*step
      put(kit,fence(step),yaw===0?u:x,yaw===0?z:u,yaw,FLOOR-.02)
    }
  }
}
// Two leaves of bars on a rail, with a lamp on each post and a notice. Open ones have
// slid aside behind the fence.
function gate(kit,{side,at,wide,open,name}){
  const x=side?side*FENCE.x1:at,z=side?at:FENCE.z1,yaw=side?-side*quarter:Math.PI,leaf=wide/2,bars=Math.round(leaf/.48)
  for(const s of SIDES){
    const post=s*leaf,middle=s*leaf*(open?1.5:.5),back=open?.34:0,u=post-middle,parts=[part(u,1.4,0,.24,2.8,.24,STEEL,M.METAL),trim(lamp(u,2.92,0,.22,.2,.22,AMBER,'drum')),
      part(0,2.2,back,leaf-.1,.09,.07,GALV,M.METAL),part(0,.24,back,leaf-.1,.14,.09,YELLOW,M.METAL)]
    for(let i=0;i<bars;i++)parts.push(part(((i+.5)/bars-.5)*(leaf-.1),1.22,back,.045,1.96,.045,GALV,M.METAL))
    parts.push(part(0,1.45,back+.07,1.9,.6,.03,s<0?0xb3261c:WHITE,M.METAL),trim(s<0?kit.sign('AIRSIDE - KEEP OUT',0,1.45,back+.1,1.8,.26,CHALK):kit.sign(name,0,1.45,back+.1,1.2,.34,BLACK)))
    Object.assign(kit.prop('fence',x+Math.cos(yaw)*middle,z-Math.sin(yaw)*middle,vec(leaf,2.5,.16),parts,rot(0,yaw),null,FLOOR-.02),{mass:.3})
  }
}
function camera(kit,x,z){
  const yaw=Math.atan2(-x,1100-z),parts=[part(0,.15,0,.6,.3,.6,STONE,M.CONCRETE),part(0,2.9,0,.13,5.6,.13,WHITE,M.METAL,ID,'rod'),part(0,5.5,.3,.07,.07,.7,STEEL,M.METAL),
    part(0,5.34,.62,.24,.22,.62,WHITE,M.PLAIN,rot(.22)),part(0,5.28,.98,.17,.15,.1,BLACK,M.GLASS,rot(.22)),part(.0,1.5,.16,.34,.5,.2,GALV,M.METAL)]
  return Object.assign(kit.prop('sign',x,z,vec(.3,5.7,.3),parts,rot(0,yaw),null,FLOOR),{mass:.1})
}

// ---- the hill for the spotters, on the sea side of the ring road ----
export const HILL={x:-470,z:1475.5,long:58,deep:16,high:2.6}
function hill(kit){
  const {x,z,long,deep,high}=HILL,flat=5,slope=(deep-flat)/2,lean=Math.atan2(high,slope),run=Math.hypot(high,slope),ground=.22
  const grass=a=>kit.solid(a)
  grass(kit.box(x,ground+high/2-.1,z,long,high,flat,0x66733f,M.GRASS))
  for(const s of SIDES)grass(kit.box(x,ground+high/2-.16,z+s*(flat/2+slope/2)*1,long,.34,run+.2,0x66733f,M.GRASS,rot(s*lean)))
  for(const s of SIDES)grass(kit.box(x+s*(long/2+slope/2),ground+high/2-.16,z,run+.2,.34,flat,0x66733f,M.GRASS,rot(0,0,-s*lean)))
  // Round corners: a fan of narrow slopes, each as wide as its share of the quarter circle.
  const FAN=4,share=Math.PI/2/FAN,wide=2*slope*Math.sin(share/2)+.1
  for(const u of SIDES)for(const v of SIDES)for(let i=0;i<FAN;i++){
    const a=(i+.5)*share,dx=u*Math.sin(a),dz=v*Math.cos(a)
    grass(kit.box(x+u*long/2+dx*slope/2,ground+high/2-.16,z+v*flat/2+dz*slope/2,wide,.34,run+.2,0x66733f,M.GRASS,rot(lean,Math.atan2(dx,dz),0)))
  }
  // A path on top, a stair up from the road, a rail towards the slope.
  kit.box(x,ground+high+.01,z-.6,long-3,.03,2.2,0xa79a80,M.PAVING)
  const steps=9
  for(let i=0;i<steps;i++)kit.solid(kit.box(x,ground+(i+.5)/steps*high*.98,z-flat/2-slope+(i+.5)/steps*slope,3,high/steps+.02,slope/steps+.06,STONE,M.CONCRETE))
  for(const s of SIDES)kit.box(x+s*1.6,ground+high*.5+.95,z-flat/2-slope/2,.06,.06,run,STEEL,M.METAL,rot(-lean))
  for(const u of [-22,-14.5,-7,7,14.5,22]){
    const parts=[part(0,.45,0,2.4,.07,.5,0x8a6238,M.WOOD),part(0,.78,.27,2.4,.32,.06,0x8a6238,M.WOOD,rot(.15)),...SIDES.map(s=>part(s*.95,.22,.02,.09,.44,.5,STEEL,M.METAL))]
    Object.assign(kit.prop('bench',x+u,z+.9,vec(2.4,.95,.7),parts,rot(0,0),null,ground+high),{mass:.09})
  }
  // A telescope for a coin, and a board that explains what flies past.
  Object.assign(kit.prop('sign',x+3.2,z-1.6,vec(.5,1.6,.5),[part(0,.6,0,.16,1.2,.16,STEEL,M.METAL,ID,'drum'),part(0,1.38,-.1,.26,.26,.72,0x2c6f78,M.METAL,rot(-.1),'box'),part(0,1.36,-.5,.2,.2,.1,BLACK,M.GLASS)],ID,null,ground+high),{mass:.07})
  Object.assign(kit.prop('sign',x-4,z-2.1,vec(2.6,1.5,.2),[...SIDES.map(s=>part(s*1.1,.5,0,.08,1,.08,STEEL,M.METAL)),part(0,1.1,0,2.5,.8,.07,0x1f4f63,M.PLAIN,rot(.35)),
    {...kit.sign('SPOTTERS HILL',0,1.14,.07,2.1,.3,CHALK,rot(0,Math.PI))}],rot(0,Math.PI),null,ground+high),{mass:.08})
  // People meet on the grass at its foot: nobody of the crowd climbs a slope of solids.
  kit.place('Spotters hill',x+long/2+17,z-1.5,'crowd')
}

// Small lamps on stalks beside the runways and lanes, for those who walk there by day.
function fixtures(kit,lights){
  for(const {x,z,kind} of lights){
    if(kind!==LIGHT.EDGE&&kind!==LIGHT.SIDE)continue
    kit.box(x,FLOOR+.13,z,.1,.28,.1,YELLOW,M.METAL,ID,'rod')
    kit.box(x,FLOOR+.33,z,.16,.15,.16,kind===LIGHT.EDGE?0xe9eef0:0x2c4fc4,M.GLASS,ID,'ball')
  }
}
export function edge(kit,lights){
  const {x1,z1}=FENCE
  for(const s of SIDES)run(kit,s*x1,NORTH,z1-NORTH,quarter,GATES.filter(g=>g.side===s))
  run(kit,-x1,z1,x1*2,0,GATES.filter(g=>!g.side))
  for(const g of GATES)gate(kit,g)
  for(const [x,z] of CAMERAS)camera(kit,x,z)
  hill(kit)
  fixtures(kit,lights)
}
