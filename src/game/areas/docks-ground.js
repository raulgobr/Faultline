// Ironside Docks: asphalt, rails, paint and the edge of the quay. None of this
// can be knocked over, so it is fixed ground.
import {ID,MAT as M,TAU,part,rot,vec} from '../common.js'
import {EDGE,RAILS,TOP,quay,railRuns,sidings,slip,yard} from './docks-plan.js'

const WHITE=0xd2cec0,YELLOW=0xc99a34,STONE=0xa39e93,IRON=0x6d6f70,asphalt=0x55575a
const flat=rot(TAU/4)

// Tarmac on the paving of a lot, and what is painted on it.
function pads(kit){
  const pad=(x0,x1,z0,z1,color=asphalt)=>
    kit.box((x0+x1)*.5,TOP+.012,(z0+z1)*.5,x1-x0,.026,z1-z0,color,M.ROAD)
  pad(-775,-681,-159,47,0x4f5153)
  pad(-663,-513,-159,47)
  pad(-775,-681,65,159)
  pad(-663,-548,99.6,123.8,0x57595b)
}
const painter=kit=>(x,z,w,d,color=WHITE,q=ID)=>kit.box(x,TOP+.031,z,w,.014,d,color,M.MARK,q)

// Slots for forty-foot boxes: a tick at every corner is what remains of the paint.
function yardPaint(kit,paint){
  const {blocks,rows,row,slots,slot,lane}=yard,wide=rows*row
  for(const [n,x] of blocks.entries()){
    for(const z of slots)for(let i=0;i<=rows;i+=2)
      paint(x-wide*.5+i*row,z-slot*.5,.9,.12)
    for(const s of [-1,1])for(const [z0,z1] of [[-153.6,-88.4],[-72.6,-7.4]])
      paint(x+s*(wide*.5+.42),(z0+z1)*.5,.14,z1-z0,YELLOW)
    // Lane of the lorries, and the runways of the portal crane beside it.
    for(let z=-150;z<-8;z+=9)paint(x+wide*.5+lane*.5+.5,z,.14,3.4)
    kit.box(x+wide*.5+lane*.5+.3,TOP+.031,2,3.2,.014,.5,WHITE,M.MARK)
    for(const s of [-1,1])kit.box(x+(s<0?-wide*.5-1.5:wide*.5+lane+1.3),TOP+.030,-80.5,1.5,.012,146,0x8a877e,M.CONCRETE)
    if(n%2)paint(x,3,wide,.3,YELLOW)
  }
}
// Four queues before the gate, arrows and a stop line.
function gatePaint(kit,paint){
  for(let i=0;i<=4;i++)paint(-612+i*7,20,.14,24,i%4?WHITE:YELLOW)
  for(let i=0;i<4;i++){
    paint(-608.5+i*7,29,5.6,.4)
    paint(-608.5+i*7,14,.22,3)
    for(const s of [-1,1])paint(-608.5+i*7+s*.42,12.7,.2,1.5,WHITE,rot(0,s*.62))
  }
}
// Two rails sunk into the ground, the groove for the flange beside them.
function track(kit,at,from,to,gauge=1.44,wide=.075){
  const middle=(from+to)*.5,long=to-from
  for(const s of [-1,1]){
    kit.box(at+s*gauge*.5,TOP+.03,middle,wide,.028,long,0xb1b0ab,M.METAL)
    kit.box(at+s*(gauge*.5-.075),TOP+.028,middle,.065,.01,long,0x1c1d1e,M.PLAIN)
  }
}
function railways(kit,paint){
  for(const x of sidings)track(kit,x,-158,46)
  for(const x of [-760.4,-744.8])kit.box(x,TOP+.17,-56,2.2,.34,176,0x8f8b81,M.CONCRETE)
  for(const s of [-1,1])for(const x of [-760.4,-744.8])paint(x+s*1.45,-56,.12,176,YELLOW)
  // Every so often a sleeper shows where the tarmac has worn away.
  for(const [n,x] of sidings.entries())for(let i=0;i<26;i++)
    if((i*7+n*3)%5<3)kit.box(x,TOP+.027,-154+i*7.7,2.3,.012,.26,0x47392c,M.WOOD)
}

// The rails of the cranes stand in a trench with a cable duct beside it.
function craneRails(kit){
  for(const [from,to] of railRuns)for(const x of [RAILS.sea,RAILS.land]){
    const middle=(from+to)*.5,long=to-from
    kit.box(x,TOP+.008,middle,1.1,.018,long,0x6f6d68,M.CONCRETE)
    kit.box(x,TOP+.045,middle,.13,.07,long,0xa9a8a3,M.METAL)
    kit.box(x+.95,TOP+.008,middle,.4,.02,long,0x3a3c3e,M.VENT)
    // Buffers at the ends, against a crane that runs away in the wind.
    for(const z of [from,to])kit.box(x,TOP+.55,z,.9,1.1,.5,0xb8912f,M.METAL)
  }
}
function quayPaint(kit,paint){
  for(const [from,to] of railRuns){
    const middle=(from+to)*.5,long=to-from
    paint(RAILS.sea+2.1,middle,.16,long,YELLOW)
    for(const x of [-471.4,-476.4,-481.4,-486.4])for(let z=from+4;z<to-3;z+=8)paint(x,z,.14,3.2)
  }
  // Nobody parks in front of the market or where the cranes let down their load.
  for(let i=0;i<13;i++)paint(-487+i*1.7,76,.22,2.6,YELLOW,rot(0,.7))
}
// Coping, ladders, and lorry tyres that keep the ships off the wall.
function edge(kit){
  for(const [z0,z1] of [[quay.top,43],[69,quay.bottom]]){
    kit.box(EDGE-.32,TOP+.07,(z0+z1)*.5,.62,.15,z1-z0,STONE,M.CONCRETE)
    kit.box(EDGE+.04,-.35,(z0+z1)*.5,.08,.5,z1-z0,0x5a4636,M.WOOD)
  }
  for(let z=-160;z<=162;z+=11.5){
    if(z>38&&z<74)continue
    for(const y of [-.75,-1.9])kit.box(EDGE+.24,y,z,1.5,.46,1.5,0x1b1c1e,M.TIRE,rot(0,0,TAU/4),'drum')
    kit.box(EDGE+.05,-1.3,z+3.4,.12,2.3,.5,0x6b4a34,M.METAL)
  }
}
// The slip: keel blocks and greased ways that run out over the edge.
function ways(kit){
  const {x,z,long}=slip
  for(let i=0;i<7;i++){
    const at=z-long*.42+i*long*.14
    kit.box(x+5,TOP+.17,at,27,.34,.8,0x6b5136,M.WOOD)
  }
}

export function layGround(kit){
  const paint=painter(kit)
  kit.box((quay.left+quay.right)*.5,.095,0,quay.right-quay.left,.25,quay.bottom-quay.top,0xa8a297,M.PAVING)
  pads(kit)
  yardPaint(kit,paint)
  gatePaint(kit,paint)
  railways(kit,paint)
  craneRails(kit)
  quayPaint(kit,paint)
  edge(kit)
  ways(kit)
}
